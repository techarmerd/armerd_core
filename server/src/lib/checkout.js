import { badRequest, forbidden } from './http.js';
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
import { ensureStringingService } from './clubBootstrap.js';
import { getClubModules } from './features.js';

export const STRING_SKU = 'SVC-STRING';

/**
 * Creates an order inside a transaction. Used by both the POS and online checkout so the
 * rules (stock, pricing, tax, account limits, stringing) are identical on every channel.
 *
 * lines: [{ variantId, qty, stringing?: { stringName, tension, stringVariantId?, metres? } }]
 */
export async function createOrder(tx, opts) {
  const { club, channel, fulfilment, paymentMethod, membership, customer, customerName, locationId, shipAddress, actorKind, actorName, userId } = opts;
  const anyLocation = !!opts.anyLocation;
  const strictLocation = !!opts.strictLocation;
  const useStoreCredit = !!opts.useStoreCredit;
  const mods = await getClubModules();
  if (paymentMethod === 'ACCOUNT' && !mods.members) throw forbidden('Members & billing is currently locked.');
  if (channel === 'ONLINE' && paymentMethod === 'CARD' && config.payments === 'off') {
    throw badRequest(mods.members ? 'Online card payment isn’t open yet. Choose pay at pickup, or pay on your club account.' : 'Online card payment isn’t open yet. Choose pay at pickup.');
  }
  if (channel === 'POS' && (paymentMethod === 'SPLIT' || paymentMethod === 'ACCOUNT' || Array.isArray(opts.payments))) {
    throw badRequest('POS only accepts Card, Cash, UPI, or Store Credit.');
  }
  const staffMaxDiscountPct = opts.staffMaxDiscountPct ?? null; // null = no limit (club admin)
  if (!opts.lines?.length) throw badRequest('Add at least one item');
  // Stock is checked and then deducted in this transaction. Without a lock, two orders for the last item can both
  // pass the check and oversell it, so orders for one club take turns (the lock lasts until this transaction ends).
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${club.id}))`;

  const freshMember = membership ? await tx.membership.findUnique({ where: { id: membership.id } }) : null;

  const ids = [...new Set(opts.lines.map((l) => l.variantId))];
  const variants = await tx.variant.findMany({ where: { id: { in: ids }, clubId: club.id }, include: { product: true } });
  const byId = Object.fromEntries(variants.map((v) => [v.id, v]));
  const stock = await stockFor(club.id, ids, tx, strictLocation ? locationId : null);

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
    const customUnitCents = channel === 'POS' && opts.stringJobId && v.isService && Number.isInteger(l.unitCents) && l.unitCents >= 0 && l.unitCents <= 100000000
      ? l.unitCents
      : null;
    orderLines.push({ variantId: v.id, name: v.product.name + (optText ? ' · ' + optText : ''), qty: l.qty, unitCents: customUnitCents ?? v.priceCents });
    if (l.stringing) {
      if (!v.product.allowStringing) throw badRequest(v.product.name + ' cannot be pre-strung');
      for (let i = 0; i < l.qty; i++) stringRequests.push({ racquet: v.product.name + (optText ? ' ' + optText : ''), ...l.stringing, lineIndex: orderLines.length - 1 });
    }
  }
  const multiLoc = strictLocation ? false : (!mods.locations || channel === 'POS' || anyLocation);
  for (const [variantId, qty] of Object.entries(need)) {
    const have = multiLoc
      ? (stock[variantId]?.total ?? 0)
      : (stock[variantId]?.byLocation?.[locationId] ?? 0);
    if (have < qty) throw badRequest(`Only ${Math.max(have, 0)} of ${byId[variantId].product.name} left`);
  }

  const reelIds = [...new Set(stringRequests.map((s) => s.stringVariantId).filter(Boolean))];
  const stringVariants = reelIds.length ? await tx.variant.findMany({ where: { id: { in: reelIds }, clubId: club.id, unit: { in: ['m', 'each'] } }, include: { product: { select: { name: true } } } }) : [];
  const strVarById = Object.fromEntries(stringVariants.map((r) => [r.id, r]));
  if (reelIds.length && stringRequests.length) {
    const strStock = await stockFor(club.id, reelIds, tx, strictLocation ? locationId : null);
    const strNeed = {};
    for (const s of stringRequests) {
      const sv = s.stringVariantId ? strVarById[s.stringVariantId] : null;
      if (!sv) continue;
      const used = sv.unit === 'm' ? (s.metres ?? 11) : 1;
      strNeed[sv.id] = (strNeed[sv.id] || 0) + used;
    }
    for (const [svId, qtyUsed] of Object.entries(strNeed)) {
      const have = strStock[svId]?.total ?? 0;
      if (have < qtyUsed) throw badRequest(`Not enough ${strVarById[svId].product.name} in stock for stringing`);
    }
  }

  if (stringRequests.length) {
    const svc = await ensureStringingService(tx, club.id);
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
  const creditApplied = useStoreCredit && freshMember?.storeCreditCents > 0 ? Math.min(totalCents, freshMember.storeCreditCents) : 0;
  const dueCents = totalCents - creditApplied;
  const feeCents = channel === 'ONLINE' ? await platformFeeFor(Math.max(0, dueCents - shipCents), club, fulfilment) : 0;

  let paymentStatus = 'PENDING';
  let paymentRef = null;
  if (dueCents === 0 && creditApplied > 0) {
    paymentStatus = 'PAID';
    paymentRef = 'store_credit';
  } else if (paymentMethod === 'CARD' || paymentMethod === 'CASH' || paymentMethod === 'UPI') {
    if ((paymentMethod === 'CASH' || paymentMethod === 'UPI') && channel !== 'POS') {
      throw badRequest(`${paymentMethod === 'CASH' ? 'Cash' : 'UPI'} is only taken in store`);
    }
    const pay = paymentMethod === 'CARD' ? await payments.charge({ amountCents: dueCents, club }) : { ref: paymentMethod.toLowerCase() };
    paymentStatus = 'PAID';
    paymentRef = pay.ref;
  } else if (paymentMethod === 'ACCOUNT') {
    if (!freshMember?.isMember) throw badRequest('Charging to an account needs a linked club membership');
    if (freshMember.balanceCents + dueCents > freshMember.limitCents) {
      throw badRequest(`This would take the account over its ${new Intl.NumberFormat('en-US', { style: 'currency', currency: club.currency }).format(freshMember.limitCents / 100)} limit`);
    }
    paymentStatus = 'PAID';
    paymentRef = 'account';
  } else if (paymentMethod === 'PAY_AT_PICKUP') {
    if (fulfilment !== 'PICKUP') throw badRequest('Pay at pickup only works for pickup orders');
  } else {
    throw badRequest('Unsupported payment method');
  }

  const order = await tx.order.create({
    data: {
      clubId: club.id,
      customerId: customer?.id ?? null,
      membershipId: freshMember?.id ?? null,
      customerName: customerName || customer?.name || freshMember?.name || 'Walk-in',
      channel, fulfilment, paymentMethod, paymentStatus, paymentRef,
      status: channel === 'POS' ? 'COMPLETED' : 'NEW',
      completedAt: channel === 'POS' ? new Date() : null,
      subtotalCents, taxCents, shipCents, totalCents, storeCreditCents: creditApplied, feeCents, discountCents, discountLabel, promoId,
      shipAddress: shipAddress ?? undefined,
      pickupCode: channel === 'ONLINE' && fulfilment === 'PICKUP' ? String(crypto.randomInt(100000, 1000000)) : null,
      locationId
    }
  });
  const createdLines = [];
  for (const ol of orderLines) {
    createdLines.push(await tx.orderLine.create({ data: { ...ol, orderId: order.id } }));
  }
  order.lines = createdLines;
  const ref = orderNo(order.seq);
  if (channel === 'ONLINE' && fulfilment === 'SHIP') await createDelivery(tx, order, club);

  for (const [variantId, qty] of Object.entries(need)) {
    if (!multiLoc) {
      await move(tx, { clubId: club.id, variantId, locationId, qty: -qty, reason: 'SALE', ref, userId });
      continue;
    }
    let rem = qty;
    const byLoc = stock[variantId]?.byLocation || {};
    const here = Math.max(0, byLoc[locationId] || 0);
    if (here > 0) {
      const take = Math.min(rem, here);
      await move(tx, { clubId: club.id, variantId, locationId, qty: -take, reason: 'SALE', ref, userId });
      rem -= take;
    }
    if (rem > 0) {
      const others = Object.entries(byLoc)
        .filter(([id, q]) => id !== locationId && q > 0)
        .sort((a, b) => b[1] - a[1]);
      for (const [otherLocId, q] of others) {
        if (rem <= 0) break;
        const take = Math.min(rem, q);
        await move(tx, { clubId: club.id, variantId, locationId: otherLocId, qty: -take, reason: 'SALE', ref, userId });
        rem -= take;
      }
    }
    if (rem > 0) {
      await move(tx, { clubId: club.id, variantId, locationId, qty: -rem, reason: 'SALE', ref, userId });
    }
  }
  if (creditApplied > 0 && freshMember) {
    await tx.membership.update({ where: { id: freshMember.id }, data: { storeCreditCents: { decrement: creditApplied } } });
  }
  if (paymentMethod === 'ACCOUNT' && dueCents > 0) {
    await tx.accountEntry.create({ data: { membershipId: freshMember.id, amountCents: dueCents, description: (channel === 'POS' ? 'Pro shop ' : 'Online ') + ref, orderId: order.id } });
    await tx.membership.update({ where: { id: freshMember.id }, data: { balanceCents: { increment: dueCents } } });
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
  for (const s of stringRequests) {
    const sv = s.stringVariantId ? strVarById[s.stringVariantId] : null;
    const line = createdLines[s.lineIndex];
    const job = await tx.stringJob.create({
      data: {
        clubId: club.id, orderId: order.id, orderLineId: line?.id ?? null, customerId: customer?.id ?? null,
        customerName: order.customerName, racquet: s.racquet, stringName: s.stringName,
        stringVariantId: sv?.id ?? null, metres: sv ? (sv.unit === 'm' ? (s.metres ?? 11) : 1) : 0, tension: s.tension,
        dueAt: new Date(Date.now() + 24 * 3600 * 1000)
      }
    });
    if (line && !line.stringJobId) {
      line.stringJobId = job.id;
      await tx.orderLine.update({ where: { id: line.id }, data: { stringJobId: job.id } });
    }
  }
  if (opts.stringJobId) {
    const sj = await tx.stringJob.findFirst({ where: { id: String(opts.stringJobId), clubId: club.id } });
    if (!sj) throw badRequest('String job not found');
    if (sj.orderId) throw badRequest('Payment has already been collected for this string job.');
    await tx.stringJob.update({ where: { id: sj.id }, data: { orderId: order.id, orderLineId: createdLines[0]?.id ?? null } });
  }
  await event(tx, order.id, channel === 'POS' ? 'Paid in store' : 'Order placed', actorKind, actorName);
  return order;
}
