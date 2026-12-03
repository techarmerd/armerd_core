import crypto from 'node:crypto';
import { prisma } from './db.js';
import { badRequest, notFound, HttpError } from './http.js';
import { move } from './stock.js';
import { payments } from './payments.js';
import { notify } from './notify.js';
import { notifyUser } from './notifyUser.js';
import { alertClub } from './clubAlerts.js';
import { orderNo } from './money.js';
import { markReady, cancelDelivery, afterCancel, refreshBatch } from './dispatch.js';

export const FLOW = {
  PICKUP: ['NEW', 'PICKING', 'READY', 'COMPLETED'],
  SHIP: ['NEW', 'PICKING', 'READY', 'SHIPPED', 'COMPLETED'],
  IN_STORE: ['COMPLETED']
};

export const STATUS_LABEL = {
  PICKUP: { NEW: 'Order placed', PICKING: 'Picking', READY: 'Ready for pickup', COMPLETED: 'Picked up' },
  SHIP: { NEW: 'Order placed', PICKING: 'Picking', READY: 'Packed', SHIPPED: 'Out for delivery', COMPLETED: 'Delivered' },
  IN_STORE: { COMPLETED: 'Paid in store' }
};

export const orderInclude = {
  lines: { include: { variant: { select: { sku: true, options: true, productId: true, isService: true } } } },
  events: { orderBy: { createdAt: 'asc' } },
  returns: { include: { lines: true } },
  stringJobs: true,
  delivery: { include: { rider: { select: { vehicle: true, user: { select: { name: true } } } } } },
  club: { select: { id: true, name: true, slug: true, returnWindowDays: true, currency: true, returnInstructions: true, city: true, addressLine: true, phone: true, hours: true, postcode: true, lat: true, lng: true } },
  customer: { select: { id: true, name: true, email: true, phone: true } },
  membership: { select: { id: true, memberNo: true, name: true, balanceCents: true } }
};

// Can the player cancel this order themselves? Open orders can, until the club has done something that can't be
// undone: the courier has it (SHIPPED), a delivery is packed (READY), or stringing on their racquet has started.
export function cancelability(o) {
  if (['CANCELLED', 'COMPLETED'].includes(o.status)) return { ok: false, reason: null };
  if (o.status === 'SHIPPED') return { ok: false, reason: 'Your order is on its way, so it can’t be cancelled. When it arrives you can return it.' };
  if (o.fulfilment === 'SHIP' && o.status === 'READY') return { ok: false, reason: 'Your order is packed and about to leave the club. Contact the club if you need to change it.' };
  if ((o.stringJobs || []).some((j) => ['IN_PROGRESS', 'READY'].includes(j.status))) return { ok: false, reason: 'Stringing on your racquet has already started, so the order can’t be cancelled.' };
  return { ok: true, reason: null };
}

export const presentOrder = (o) => ({
  ...o,
  number: orderNo(o.seq),
  statusLabel: o.status === 'CANCELLED' ? 'Cancelled' : STATUS_LABEL[o.fulfilment]?.[o.status] || o.status,
  flow: FLOW[o.fulfilment].map((s) => ({ status: s, label: STATUS_LABEL[o.fulfilment][s] }))
});

export function event(db, orderId, message, actorKind = 'SYSTEM', actorName = null) {
  return db.orderEvent.create({ data: { orderId, message, actorKind, actorName } });
}

// Move an order one step along its flow. Collecting a pay-at-pickup order requires a payment method.
// Handing a pickup order to the player needs their pickup code (shown only on their own order page), so the
// person collecting is the person who ordered. Rules:
//  - the code must match; 5 wrong tries lock the check (the count is saved even though the request fails)
//  - the club admin (or an Armerd admin, with a reason) can verify in person instead, and it's recorded
// Runs before the hand-over transaction so a wrong guess is counted and kept.
export const MAX_CODE_ATTEMPTS = 5;
async function verifyPickup(orderId, { pickupCode, manualReason, canOverride }) {
  const o = await prisma.order.findUnique({ where: { id: orderId }, omit: { pickupCode: false, pickupAttempts: false } });
  if (!o) throw notFound('Order not found');
  if (!(o.fulfilment === 'PICKUP' && o.channel === 'ONLINE' && o.status === 'READY' && o.pickupCode)) return null;
  if (manualReason) {
    if (!canOverride) throw new HttpError(403, 'Only the club admin can hand over an order without the player’s code.');
    if (String(manualReason).trim().length < 3) throw badRequest('Say how you checked who is collecting, for example photo ID.');
    return { by: 'MANUAL', note: String(manualReason).trim() };
  }
  if (o.pickupAttempts >= MAX_CODE_ATTEMPTS) throw badRequest('Too many wrong codes. Ask the club admin to verify the player in person.');
  const given = String(pickupCode || '').replace(/\D/g, '');
  if (given.length !== 6) throw badRequest('Enter the 6-digit pickup code from the player’s order page.');
  if (!crypto.timingSafeEqual(Buffer.from(given), Buffer.from(o.pickupCode))) {
    const tries = o.pickupAttempts + 1;
    await prisma.order.update({ where: { id: orderId }, data: { pickupAttempts: tries } });
    const left = MAX_CODE_ATTEMPTS - tries;
    throw badRequest(left > 0 ? `That code is wrong. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'That code is wrong. Checking is now locked: ask the club admin to verify the player in person.');
  }
  return { by: 'CODE' };
}

// A rider collects a packed delivery order only against their pickup PIN (shown in the rider's app), so the
// parcel goes to the person Armerd sent. Same lock-out as the pickup code; the club admin or an Armerd admin
// can hand over without it, with a reason.
async function verifyRider(orderId, { riderPin, manualReason, canOverride }) {
  const d = await prisma.delivery.findUnique({ where: { orderId }, omit: { pickupPin: false, pickupAttempts: false } });
  if (!d) return null;
  if (manualReason) {
    if (!canOverride) throw new HttpError(403, 'Only the club admin can hand over a delivery without the rider’s PIN.');
    if (String(manualReason).trim().length < 3) throw badRequest('Say who collected it and how you checked.');
    return { by: 'MANUAL', note: String(manualReason).trim() };
  }
  if (!d.riderId) throw badRequest('No rider has taken this delivery yet. Wait for one to be assigned.');
  if (d.pickupAttempts >= MAX_CODE_ATTEMPTS) throw badRequest('Too many wrong PINs. Ask the club admin to verify the rider in person.');
  const given = String(riderPin || '').replace(/\D/g, '');
  if (given.length !== 4) throw badRequest('Enter the 4-digit pickup PIN from the rider’s app.');
  if (!crypto.timingSafeEqual(Buffer.from(given), Buffer.from(d.pickupPin))) {
    const tries = d.pickupAttempts + 1;
    await prisma.delivery.update({ where: { id: d.id }, data: { pickupAttempts: tries } });
    const left = MAX_CODE_ATTEMPTS - tries;
    throw badRequest(left > 0 ? `That PIN is wrong. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'That PIN is wrong. Checking is now locked: ask the club admin to verify the rider in person.');
  }
  return { by: 'PIN' };
}

// Player views also load the delivery code, which only the player ever sees (the rider asks for it at the door).
export const playerInclude = { ...orderInclude, delivery: { omit: { dropPin: false }, include: { rider: { select: { vehicle: true, user: { select: { name: true } } } } } } };
export function playerOrder(o) {
  const p = presentOrder(o);
  const code = o.fulfilment === 'SHIP' && ['READY', 'SHIPPED'].includes(o.status) ? o.delivery?.dropPin : undefined;
  if (p.delivery) { const { dropPin, ...rest } = p.delivery; p.delivery = rest; }
  return { ...p, pickupCode: showPickupCode(o), deliveryCode: code };
}

// What a player may see of their own order: the pickup code only while it's Ready for collection.
export const showPickupCode = (o) => (o.fulfilment === 'PICKUP' && o.status === 'READY' ? o.pickupCode : undefined);

export async function advanceOrder(orderId, { actorKind, actorName, collectWith, note, pickupCode, riderPin, manualReason, canOverride, viaRider }) {
  const cur = await prisma.order.findUnique({ where: { id: orderId }, select: { fulfilment: true, status: true } });
  if (!cur) throw notFound('Order not found');
  const isShip = cur.fulfilment === 'SHIP';
  // Armerd's riders finish deliveries (with the player's code); a club can't mark its own parcel delivered.
  if (isShip && cur.status === 'SHIPPED' && !viaRider && !(actorKind === 'ADMIN' && manualReason)) {
    throw badRequest('Armerd’s rider completes this delivery with the player’s code. If something went wrong, contact Armerd support.');
  }
  let verified = null;
  if (isShip && cur.status === 'READY') verified = await verifyRider(orderId, { riderPin, manualReason, canOverride });
  else verified = await verifyPickup(orderId, { pickupCode, manualReason, canOverride });
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { customer: true, club: true } });
    if (!order) throw notFound('Order not found');
    if (order.status === 'CANCELLED' || order.status === 'COMPLETED') throw badRequest('This order is already closed');
    const flow = FLOW[order.fulfilment];
    const next = flow[flow.indexOf(order.status) + 1];
    if (!next) throw badRequest('Nothing left to do on this order');

    const data = { status: next, ...(verified && !isShip && { pickupVerifiedAt: new Date(), pickupVerifiedBy: verified.by }) };
    if (next === 'COMPLETED' && order.paymentStatus === 'PENDING') {
      if (!['CARD', 'CASH'].includes(collectWith)) throw badRequest('Take payment (card or cash) before handing over');
      const pay = await payments.charge({ amountCents: order.totalCents, club: order.club });
      Object.assign(data, { paymentStatus: 'PAID', paymentRef: pay.ref, paymentMethod: collectWith });
    }
    const updated = await tx.order.update({ where: { id: orderId }, data });
    const label = STATUS_LABEL[order.fulfilment][next];
    await event(tx, orderId, label + (verified ? (verified.by === 'CODE' ? ' · pickup code verified' : verified.by === 'PIN' ? ' · rider PIN verified' : ' · verified in person: ' + verified.note) : '') + (note ? ' · ' + note : ''), actorKind, actorName);

    if (next === 'READY' && order.fulfilment === 'PICKUP') {
      await notifyUser(order.customerId, { kind: 'order', title: `${orderNo(order.seq)} is ready for pickup`, body: `Collect it at ${order.club.name}${order.club.addressLine ? ', ' + order.club.addressLine : ''}. Show your pickup code at the desk.`, link: '/me/orders/' + order.id }, tx);
    }
    if (next === 'READY' && order.fulfilment === 'SHIP') await notifyUser(order.customerId, { kind: 'order', title: `${orderNo(order.seq)} is packed`, body: 'An Armerd rider will collect it shortly.', link: '/me/orders/' + order.id }, tx);
    if (next === 'SHIPPED') {
      const del = await tx.delivery.update({ where: { orderId }, data: { status: 'PICKED_UP', pickedUpAt: new Date() } });
      if (del.batchId) await tx.deliveryBatch.updateMany({ where: { id: del.batchId, status: { in: ['OPEN', 'ACCEPTED'] } }, data: { status: 'IN_PROGRESS', startedAt: new Date() } });
      await notifyUser(order.customerId, { kind: 'order', title: `${orderNo(order.seq)} is on its way`, body: 'Your rider has it. Have your delivery code ready: you show it when it arrives.', link: '/me/orders/' + order.id }, tx);
    }
    if (next === 'COMPLETED' && isShip) await tx.delivery.update({ where: { orderId }, data: { status: 'DELIVERED', deliveredAt: new Date() } });
    if (next === 'COMPLETED') await notifyUser(order.customerId, { kind: 'order', title: order.fulfilment === 'SHIP' ? `${orderNo(order.seq)} was delivered` : `${orderNo(order.seq)} was collected`, body: 'If anything is wrong you can start a return from the order page.', link: '/me/orders/' + order.id }, tx);
    return updated;
  }).then(async (updated) => {
    if (isShip) {
      if (updated.status === 'READY') await markReady(orderId);
      else { const d = await prisma.delivery.findUnique({ where: { orderId }, select: { batchId: true } }); if (d?.batchId) await refreshBatch(d.batchId); }
    }
    return updated;
  });
}

// Cancel an open order: put stock back, refund or reverse the account charge.
export async function cancelOrder(orderId, { actorKind, actorName, reason, userId }) {
  let batchId = null;
  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { lines: { include: { variant: true } }, club: true } });
    if (!order) throw notFound('Order not found');
    if (['CANCELLED', 'COMPLETED', 'SHIPPED'].includes(order.status)) throw badRequest('Only open orders can be cancelled; use a return instead');

    const locationId = order.locationId;
    for (const l of order.lines) {
      if (!l.variant.isService && locationId) {
        await move(tx, { clubId: order.clubId, variantId: l.variantId, locationId, qty: l.qty, reason: 'CANCEL', ref: orderNo(order.seq), userId });
      }
    }
    let paymentStatus = order.paymentStatus;
    if (order.paymentStatus === 'PAID') {
      if (order.paymentMethod === 'ACCOUNT' && order.membershipId) {
        await tx.accountEntry.create({ data: { membershipId: order.membershipId, amountCents: -order.totalCents, description: 'Cancelled ' + orderNo(order.seq), orderId } });
        await tx.membership.update({ where: { id: order.membershipId }, data: { balanceCents: { decrement: order.totalCents } } });
      } else {
        await payments.refund({ paymentRef: order.paymentRef, amountCents: order.totalCents });
      }
      paymentStatus = 'REFUNDED';
    }
    batchId = await cancelDelivery(tx, orderId);
    await tx.stringJob.deleteMany({ where: { orderId, status: 'RECEIVED' } });
    const updated = await tx.order.update({
      where: { id: orderId },
      data: { status: 'CANCELLED', paymentStatus, refundedCents: order.paymentStatus === 'PAID' ? order.totalCents : 0, feeCents: 0 }
    });
    await event(tx, orderId, 'Cancelled' + (reason ? ' · ' + reason : ''), actorKind, actorName);
    const refunded = order.paymentStatus === 'PAID';
    if (actorKind === 'PLAYER') await alertClub(order.clubId, { kind: 'cancel', title: `${orderNo(order.seq)} was cancelled by the player`, body: `${reason || 'No reason given'}${refunded ? ' · refunded' : ''}`, link: `/club/${order.clubId}/orders` }, tx);
    await notifyUser(order.customerId, {
      kind: 'order', title: `${orderNo(order.seq)} was cancelled`,
      body: actorKind === 'PLAYER' ? (refunded ? 'Your refund is on its way.' : 'Nothing was charged.') : `${reason || 'The club cancelled it.'}${refunded ? ' You have been refunded.' : ''}`,
      link: '/me/orders/' + orderId
    }, tx);
    return updated;
  });
  await afterCancel(batchId);
  return result;
}
