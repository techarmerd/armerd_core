import { badRequest } from './http.js';
import { stockFor, move } from './stock.js';
import crypto from 'node:crypto';
import { taxFor, orderNo } from './money.js';
import { platformFeeFor } from './commission.js';
import { payments } from './payments.js';
import { event } from './orders.js';
import { bestPromotion, promoLabel } from './promos.js';
import { alertClub } from './clubAlerts.js';
import { createDelivery } from './dispatch.js';
import { config } from './config.js';

export const STRING_SKU = 'SVC-STRING';

/**
 * Creates an order inside a transaction. Used by both the POS and online checkout so the
 * rules (stock, pricing, tax, account limits, stringing) are identical on every channel.
 *
 * lines: [{ variantId, qty, stringing?: { stringName, tension, stringVariantId? } }]
 */
export async function createOrder(tx, opts) {
  const { club, channel, fulfilment, paymentMethod, membership, customer, customerName, locationId, shipAddress, actorKind, actorName, userId } = opts;
  if (channel === 'ONLINE' && paymentMethod === 'CARD' && config.payments === 'off') throw badRequest('Online card payment isn’t open yet. Choose pay at pickup, or pay on your club account.');
  const staffMaxDiscountPct = opts.staffMaxDiscountPct ?? null; // null = no limit (club admin)
  if (!opts.lines?.length) throw badRequest('Add at least one item');
  // Stock is checked and then deducted in this transaction. Without a lock, two orders for the last item can both
  // pass the check and oversell it, so orders for one club take turns (the lock lasts until this transaction ends).
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${club.id}))`;

  const ids = [...new Set(opts.lines.map((l) => l.variantId))];
  const variants = await tx.variant.findMany({ where: { id: { in: ids }, clubId: club.id }, include: { product: true } });
  const byId = Object.fromEntries(variants.map((v) => [v.id, v]));
  const stock = await stockFor(club.id, ids, tx);

  const orderLines = [];
  const stringRequests = [];
  const need = {};
  for (const l of opts.lines) {
    const v = byId[l.variantId];
    if (!v || v.product.archived) throw badRequest('An item in the cart is no longer sold');
    if (channel === 'ONLINE' && !v.product.sellOnline && !v.isService) throw badRequest(v.product.name + ' is only sold in store');
    if (channel === 'POS' && !v.product.sellPos && !v.isService) throw badRequest(v.product.name + ' is only sold online');
    if (!Number.isInteger(l.qty) || l.qty < 1) throw badRequest('Quantities must be whole numbers');
    if (!v.isService) need[v.id] = (need[v.id] || 0) + l.qty;
    const optText = Object.values(v.options || {}).join(' ');
    orderLines.push({ variantId: v.id, name: v.product.name + (optText ? ' · ' + optText : ''), qty: l.qty, unitCents: v.priceCents });
    if (l.stringing) {
      if (!v.product.allowStringing) throw badRequest(v.product.name + ' cannot be pre-strung');
      for (let i = 0; i < l.qty; i++) stringRequests.push({ racquet: v.product.name + (optText ? ' ' + optText : ''), ...l.stringing, lineIndex: orderLines.length - 1 });
    }
  }
  for (const [variantId, qty] of Object.entries(need)) {
    const have = stock[variantId]?.byLocation?.[locationId] ?? 0;
    if (have < qty) throw badRequest(`Only ${Math.max(have, 0)} of ${byId[variantId].product.name} left`);
  }

  if (stringRequests.length) {
    const svc = await tx.variant.findFirst({ where: { clubId: club.id, sku: STRING_SKU } });
    if (!svc) throw badRequest('This club has not set up a stringing service yet');
    orderLines.push({ variantId: svc.id, name: 'Stringing service', qty: stringRequests.length, unitCents: svc.priceCents });
  }

  const subtotalCents = orderLines.reduce((s, l) => s + l.qty * l.unitCents, 0);
  const money = (c) => new Intl.NumberFormat('en-US', { style: 'currency', currency: club.currency }).format(c / 100);

  // Discount, taken off before tax. Online: the best promotion (automatic sale or a coupon code the player typed).
  // In store: a discount the till operator enters, capped for front desk by the club's staff limit.
  let discountCents = 0, discountLabel = null, promoId = null;
  if (channel === 'ONLINE') {
    const promoLines = orderLines.map((l) => { const p = byId[l.variantId]?.product; return { sport: p?.sport, category: p?.category || 'Service', brand: p?.brand, totalCents: l.qty * l.unitCents }; });
    const best = await bestPromotion(tx, club.id, { lines: promoLines, code: opts.promoCode });
    if (best) { discountCents = best.discountCents; discountLabel = promoLabel(best.promo) + (best.promo.code ? ` (${best.promo.code})` : ''); promoId = best.promo.id; }
  } else if (opts.manualDiscount) {
    const d = opts.manualDiscount;
    const cents = d.percent != null ? Math.round((subtotalCents * d.percent) / 100) : d.cents || 0;
    if (cents < 0 || cents > subtotalCents) throw badRequest('That discount is more than the sale.');
    if (staffMaxDiscountPct != null && subtotalCents > 0 && (cents / subtotalCents) * 100 > staffMaxDiscountPct + 1e-9) {
      throw badRequest(`Front desk can discount up to ${staffMaxDiscountPct}%. Ask the club admin for more.`);
    }
    if (cents > 0) { discountCents = cents; discountLabel = (d.reason || 'Discount').slice(0, 60) + (d.percent != null ? ` (${d.percent}%)` : ''); }
  }
  discountCents = Math.min(discountCents, subtotalCents);
  const shipCents = fulfilment === 'SHIP' ? club.shipFeeCents : 0;
  const taxCents = taxFor(subtotalCents - discountCents, club.taxRateBps);
  const totalCents = subtotalCents - discountCents + taxCents + shipCents;
  if (channel === 'ONLINE' && club.minOrderCents && subtotalCents - discountCents < club.minOrderCents) {
    throw badRequest(`${club.name} has a ${money(club.minOrderCents)} minimum for online orders.`);
  }
  const feeCents = channel === 'ONLINE' ? await platformFeeFor(totalCents - shipCents, club, fulfilment) : 0;

  const split = channel === 'POS' && Array.isArray(opts.payments) && opts.payments.length > 1 ? opts.payments : null;
  let paymentStatus = 'PENDING';
  let paymentRef = null;
  if (split) {
    if (split.reduce((s, p) => s + p.cents, 0) !== totalCents) throw badRequest('The payments must add up to the total.');
    if (new Set(split.map((p) => p.method)).size !== split.length) throw badRequest('Use each payment method once.');
    for (const p of split) {
      if (p.method === 'ACCOUNT') {
        if (!membership?.isMember) throw badRequest('Charging to an account needs a linked club membership');
        if (membership.balanceCents + p.cents > membership.limitCents) throw badRequest('That would take the account over its limit');
      }
    }
    const cardPart = split.find((p) => p.method === 'CARD');
    const pay = cardPart ? await payments.charge({ amountCents: cardPart.cents, club }) : { ref: 'split' };
    paymentStatus = 'PAID';
    paymentRef = pay.ref;
  } else if (paymentMethod === 'CARD' || paymentMethod === 'CASH') {
    if (paymentMethod === 'CASH' && channel !== 'POS') throw badRequest('Cash is only taken in store');
    const pay = paymentMethod === 'CARD' ? await payments.charge({ amountCents: totalCents, club }) : { ref: 'cash' };
    paymentStatus = 'PAID';
    paymentRef = pay.ref;
  } else if (paymentMethod === 'ACCOUNT') {
    if (!membership?.isMember) throw badRequest('Charging to an account needs a linked club membership');
    if (membership.balanceCents + totalCents > membership.limitCents) {
      throw badRequest(`This would take the account over its ${new Intl.NumberFormat('en-US', { style: 'currency', currency: club.currency }).format(membership.limitCents / 100)} limit`);
    }
    paymentStatus = 'PAID';
    paymentRef = 'account';
  } else if (paymentMethod === 'PAY_AT_PICKUP') {
    if (fulfilment !== 'PICKUP') throw badRequest('Pay at pickup only works for pickup orders');
  }

  const order = await tx.order.create({
    data: {
      clubId: club.id,
      customerId: customer?.id ?? null,
      membershipId: membership?.id ?? null,
      customerName: customerName || customer?.name || membership?.name || 'Walk-in',
      channel, fulfilment, paymentMethod: split ? 'SPLIT' : paymentMethod, paymentStatus, paymentRef,
      payments: split ?? undefined,
      status: channel === 'POS' ? 'COMPLETED' : 'NEW',
      subtotalCents, taxCents, shipCents, totalCents, feeCents, discountCents, discountLabel, promoId,
      shipAddress: shipAddress ?? undefined,
      pickupCode: channel === 'ONLINE' && fulfilment === 'PICKUP' ? String(crypto.randomInt(100000, 1000000)) : null,
      locationId,
      lines: { create: orderLines }
    },
    include: { lines: true }
  });
  const ref = orderNo(order.seq);
  if (channel === 'ONLINE' && fulfilment === 'SHIP') await createDelivery(tx, order, club);

  for (const [variantId, qty] of Object.entries(need)) {
    await move(tx, { clubId: club.id, variantId, locationId, qty: -qty, reason: 'SALE', ref, userId });
  }
  if (paymentMethod === 'ACCOUNT') {
    await tx.accountEntry.create({ data: { membershipId: membership.id, amountCents: totalCents, description: (channel === 'POS' ? 'Pro shop ' : 'Online ') + ref, orderId: order.id } });
    await tx.membership.update({ where: { id: membership.id }, data: { balanceCents: { increment: totalCents } } });
  }
  const acct = split?.find((p) => p.method === 'ACCOUNT');
  if (acct) {
    await tx.accountEntry.create({ data: { membershipId: membership.id, amountCents: acct.cents, description: 'Pro shop ' + ref + ' (part)', orderId: order.id } });
    await tx.membership.update({ where: { id: membership.id }, data: { balanceCents: { increment: acct.cents } } });
  }
  if (promoId) await tx.promotion.update({ where: { id: promoId }, data: { used: { increment: 1 } } });
  // Tell the club when a sale takes an item down to its reorder point (at most once a day per item).
  if (Object.keys(need).length) {
    const after = await stockFor(club.id, Object.keys(need), tx);
    const day = new Date().toISOString().slice(0, 10);
    for (const variantId of Object.keys(need)) {
      const v = byId[variantId];
      const left = after[variantId]?.total ?? 0;
      if (left <= v.reorderPoint && left + need[variantId] > v.reorderPoint) {
        await alertClub(club.id, { kind: 'stock', title: `${v.product.name} is low`, body: left <= 0 ? 'Out of stock now.' : `${left} left (reorder at ${v.reorderPoint}).`, link: '/club/' + club.id + '/inventory?low=1', key: `low:${variantId}:${day}` }, tx);
      }
    }
  }
  const reelIds = [...new Set(stringRequests.map((s) => s.stringVariantId).filter(Boolean))];
  const reels = reelIds.length ? await tx.variant.findMany({ where: { id: { in: reelIds }, clubId: club.id, unit: 'm' }, select: { id: true } }) : [];
  const validReel = new Set(reels.map((r) => r.id));
  for (const s of stringRequests) {
    const reelId = validReel.has(s.stringVariantId) ? s.stringVariantId : null;
    const job = await tx.stringJob.create({
      data: {
        clubId: club.id, orderId: order.id, customerId: customer?.id ?? null,
        customerName: order.customerName, racquet: s.racquet, stringName: s.stringName,
        stringVariantId: reelId, metres: reelId ? (s.metres ?? 11) : 0, tension: s.tension,
        dueAt: new Date(Date.now() + 24 * 3600 * 1000)
      }
    });
    const src = orderLines[s.lineIndex];
    const line = order.lines.find((x) => x.variantId === src.variantId && x.name === src.name);
    if (line && !line.stringJobId) {
      line.stringJobId = job.id;
      await tx.orderLine.update({ where: { id: line.id }, data: { stringJobId: job.id } });
    }
  }
  await event(tx, order.id, channel === 'POS' ? 'Paid in store' : 'Order placed', actorKind, actorName);
  return order;
}
