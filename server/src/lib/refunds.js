import { prisma } from './db.js';
import { badRequest, notFound } from './http.js';
import { move } from './stock.js';
import { orderNo } from './money.js';
import { payments } from './payments.js';
import { event } from './orders.js';

// Refunds on an in-store (POS) sale, at the counter. Online orders are refunded through returns instead.
// The refund covers the chosen items at what was actually paid for them: their share of any discount and tax.
// Money goes back the way it came in (card, cash from the till, or the member account; a split payment is
// refunded in proportion). Cash handed back is kept in the log so the end-of-day cash count stays right.
export async function refundCounterSale(orderId, { lines, reason, restock = true, actorKind, actorName, userId }) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${orderId}))`;
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { lines: { include: { variant: true } }, club: true } });
    if (!order) throw notFound('Order not found');
    if (order.channel !== 'POS') throw badRequest('Online orders are refunded through a return request.');
    if (order.status !== 'COMPLETED') throw badRequest('Only completed sales can be refunded.');
    const log = Array.isArray(order.refundLog) ? order.refundLog : [];
    const done = {};
    for (const e of log) for (const l of e.lines || []) done[l.lineId] = (done[l.lineId] || 0) + l.qty;

    let goods = 0;
    const picked = [];
    for (const want of lines) {
      const line = order.lines.find((l) => l.id === want.orderLineId);
      if (!line) throw badRequest('One of those items isn’t on this sale.');
      const left = line.qty - (done[line.id] || 0);
      if (want.qty < 1 || want.qty > left) throw badRequest(`Only ${left} of ${line.name} can still be refunded.`);
      goods += line.unitCents * want.qty;
      picked.push({ line, qty: want.qty });
    }
    if (!picked.length) throw badRequest('Choose what to refund.');

    const discountShare = order.subtotalCents ? (order.discountCents * goods) / order.subtotalCents : 0;
    const taxable = order.subtotalCents - order.discountCents;
    const taxShare = taxable > 0 ? (order.taxCents * (goods - discountShare)) / taxable : 0;
    const remaining = order.totalCents - order.refundedCents;
    const refundCents = Math.min(remaining, Math.round(goods - discountShare + taxShare));
    if (refundCents <= 0) throw badRequest('Nothing left to refund on this sale.');

    // Pay it back the way it was paid (prioritizing cash/card/account up to what was paid, then store credit).
    const paidNonCredit = Math.max(0, order.totalCents - (order.storeCreditCents || 0));
    const prevNonCreditRefunded = log.reduce((s, e) => s + ((e.cashCents || 0) + (e.cardCents || 0) + (e.upiCents || 0) + (e.accountCents || 0)), 0);
    const remNonCredit = Math.max(0, paidNonCredit - prevNonCreditRefunded);
    const nonCreditRefund = Math.min(refundCents, remNonCredit);
    const creditRefund = refundCents - nonCreditRefund;

    const parts = Array.isArray(order.payments) && order.payments.length ? order.payments : [{ method: order.paymentMethod, cents: paidNonCredit }];
    const partsTotal = parts.reduce((s, p) => s + p.cents, 0) || 1;
    let allocated = 0, cashCents = 0, cardCents = 0, upiCents = 0, accountCents = 0;
    if (nonCreditRefund > 0) {
      for (const [i, p] of parts.entries()) {
        const share = i === parts.length - 1 ? nonCreditRefund - allocated : Math.round((nonCreditRefund * p.cents) / partsTotal);
        allocated += share;
        if (share <= 0) continue;
        if (p.method === 'CARD') { await payments.refund({ paymentRef: order.paymentRef, amountCents: share }); cardCents += share; }
        else if (p.method === 'CASH') cashCents += share;
        else if (p.method === 'UPI') upiCents += share;
        else if (p.method === 'ACCOUNT' && order.membershipId) {
          await tx.accountEntry.create({ data: { membershipId: order.membershipId, amountCents: -share, description: 'Refund ' + orderNo(order.seq), orderId: order.id } });
          await tx.membership.update({ where: { id: order.membershipId }, data: { balanceCents: { decrement: share } } });
          accountCents += share;
        }
      }
    }
    if (creditRefund > 0 && order.membershipId) {
      await tx.membership.update({ where: { id: order.membershipId }, data: { storeCreditCents: { increment: creditRefund } } });
    }

    if (restock) {
      const ref = orderNo(order.seq);
      const sales = await tx.stockMovement.findMany({ where: { clubId: order.clubId, ref, reason: 'SALE', qty: { lt: 0 } } });
      const prevReturns = await tx.stockMovement.findMany({ where: { clubId: order.clubId, ref: ref + '-R', reason: 'RETURN', qty: { gt: 0 } } });
      const availByVarLoc = {};
      for (const s of sales) {
        (availByVarLoc[s.variantId] ||= {});
        availByVarLoc[s.variantId][s.locationId] = (availByVarLoc[s.variantId][s.locationId] || 0) - s.qty;
      }
      for (const r of prevReturns) {
        if (availByVarLoc[r.variantId]?.[r.locationId]) availByVarLoc[r.variantId][r.locationId] -= r.qty;
      }
      for (const { line, qty } of picked) {
        if (line.variant.isService) continue;
        let rem = qty;
        const locs = Object.entries(availByVarLoc[line.variantId] || {}).filter(([, q]) => q > 0);
        for (const [locId, q] of locs) {
          if (rem <= 0) break;
          const put = Math.min(rem, q);
          await move(tx, { clubId: order.clubId, variantId: line.variantId, locationId: locId, qty: put, reason: 'RETURN', ref: ref + '-R', userId });
          availByVarLoc[line.variantId][locId] -= put;
          rem -= put;
        }
        if (rem > 0 && order.locationId) {
          await move(tx, { clubId: order.clubId, variantId: line.variantId, locationId: order.locationId, qty: rem, reason: 'RETURN', ref: ref + '-R', userId });
        }
      }
    }
    const newRefunded = order.refundedCents + refundCents;
    await tx.order.update({
      where: { id: order.id },
      data: {
        refundedCents: newRefunded, paymentStatus: newRefunded >= order.totalCents ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
        refundLog: [...log, { lines: picked.map((p) => ({ lineId: p.line.id, qty: p.qty })), cents: refundCents, cashCents, cardCents, upiCents, accountCents, storeCreditCents: creditRefund, reason, restock, at: new Date().toISOString() }]
      }
    });
    await event(tx, order.id, `Refunded ${new Intl.NumberFormat('en-US', { style: 'currency', currency: order.club.currency }).format(refundCents / 100)}${reason ? ' · ' + reason : ''}${restock ? '' : ' · not restocked'}`, actorKind, actorName);
    return { refundCents, cashCents, cardCents, upiCents, fully: newRefunded >= order.totalCents };
  });
}
