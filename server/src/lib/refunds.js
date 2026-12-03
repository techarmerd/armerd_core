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

    // Pay it back the way it was paid
    const parts = Array.isArray(order.payments) && order.payments.length ? order.payments : [{ method: order.paymentMethod, cents: order.totalCents }];
    let allocated = 0, cashCents = 0, cardCents = 0;
    for (const [i, p] of parts.entries()) {
      const share = i === parts.length - 1 ? refundCents - allocated : Math.round((refundCents * p.cents) / order.totalCents);
      allocated += share;
      if (share <= 0) continue;
      if (p.method === 'CARD') { await payments.refund({ paymentRef: order.paymentRef, amountCents: share }); cardCents += share; }
      else if (p.method === 'CASH') cashCents += share;
      else if (p.method === 'ACCOUNT' && order.membershipId) {
        await tx.accountEntry.create({ data: { membershipId: order.membershipId, amountCents: -share, description: 'Refund ' + orderNo(order.seq), orderId: order.id } });
        await tx.membership.update({ where: { id: order.membershipId }, data: { balanceCents: { decrement: share } } });
      }
    }

    if (restock) {
      for (const { line, qty } of picked) {
        if (!line.variant.isService && order.locationId) await move(tx, { clubId: order.clubId, variantId: line.variantId, locationId: order.locationId, qty, reason: 'RETURN', ref: orderNo(order.seq) + '-R', userId });
      }
    }
    const newRefunded = order.refundedCents + refundCents;
    await tx.order.update({
      where: { id: order.id },
      data: {
        refundedCents: newRefunded, paymentStatus: newRefunded >= order.totalCents ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
        refundLog: [...log, { lines: picked.map((p) => ({ lineId: p.line.id, qty: p.qty })), cents: refundCents, cashCents, cardCents, reason, restock, at: new Date().toISOString() }]
      }
    });
    await event(tx, order.id, `Refunded ${new Intl.NumberFormat('en-US', { style: 'currency', currency: order.club.currency }).format(refundCents / 100)}${reason ? ' · ' + reason : ''}${restock ? '' : ' · not restocked'}`, actorKind, actorName);
    return { refundCents, cashCents, cardCents, fully: newRefunded >= order.totalCents };
  });
}
