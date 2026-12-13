import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest } from '../lib/http.js';
import { roles, actorName, staffVenueLocationId } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { defaultLocationId, requireClubLocation, move } from '../lib/stock.js';
import { payments } from '../lib/payments.js';
import { notify } from '../lib/notify.js';
import { notifyUser } from '../lib/notifyUser.js';
import { event } from '../lib/orders.js';
import { orderNo, returnNo, taxFor } from '../lib/money.js';

const r = Router({ mergeParams: true });
const manage = roles('OWNER', 'STAFF');

const returnInclude = {
  lines: { include: { orderLine: { include: { variant: { select: { sku: true, costCents: true, isService: true } } } } } },
  order: {
    select: {
      id: true, seq: true, channel: true, locationId: true, paymentMethod: true, paymentStatus: true,
      customerId: true, customerName: true, membershipId: true, paymentRef: true,
      subtotalCents: true, taxCents: true, discountCents: true, shipCents: true, totalCents: true,
      storeCreditCents: true, refundedCents: true, payments: true, refundLog: true,
      customer: { select: { name: true, email: true, phone: true } }
    }
  }
};
const present = (x) => ({ ...x, number: returnNo(x.seq), orderNumber: orderNo(x.order.seq) });

r.get('/returns', async (req, res) => {
  const where = { clubId: req.club.id };
  if (req.query.status) where.status = String(req.query.status);
  const list = await prisma.returnRequest.findMany({ where, include: returnInclude, orderBy: { createdAt: 'desc' }, take: 200 });
  res.json(list.map(present));
});

r.post('/returns/:id/receive', async (req, res) => {
  const ret = await prisma.returnRequest.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!ret) throw notFound('Return not found');
  if (ret.status !== 'REQUESTED') throw badRequest('Already received');
  await prisma.returnRequest.update({ where: { id: ret.id }, data: { status: 'RECEIVED' } });
  await event(prisma, ret.orderId, 'Return ' + returnNo(ret.seq) + ' received at the pro shop', req.actorKind, actorName(req));
  res.json({ ok: true });
});

const decideSchema = z.object({
  approve: z.boolean(),
  condition: z.enum(['RESELLABLE', 'OPEN_BOX', 'DAMAGED', 'DEFECTIVE']).optional(),
  resolution: z.enum(['REFUND', 'STORE_CREDIT', 'EXCHANGE', 'NONE']).optional(),
  note: z.string().trim().optional()
}).refine((b) => !b.approve || (b.condition && b.resolution), 'Choose the condition and the resolution');

// Approving a return puts the goods back (or writes them off) and moves the money in one step.
r.post('/returns/:id/decide', manage, async (req, res) => {
  const body = parse(decideSchema, req.body);
  const ret = await prisma.returnRequest.findFirst({ where: { id: req.params.id, clubId: req.club.id }, include: returnInclude });
  if (!ret) throw notFound('Return not found');
  if (['APPROVED', 'REJECTED'].includes(ret.status)) throw badRequest('This return has already been decided');
  const ref = returnNo(ret.seq);

  if (!body.approve) {
    await prisma.returnRequest.update({ where: { id: ret.id }, data: { status: 'REJECTED', decidedAt: new Date(), note: body.note ?? ret.note } });
    await event(prisma, ret.orderId, `Return ${ref} declined${body.note ? ' · ' + body.note : ''}`, req.actorKind, actorName(req));
    await notifyUser(ret.order.customerId, { kind: 'return', title: `Return ${ref} was declined`, body: body.note || null, link: '/me/orders/' + ret.orderId });
    await audit(req, { clubId: req.club.id, action: 'return.rejected', target: ref });
    return res.json({ ok: true });
  }

  if (body.approve && body.condition === 'RESELLABLE' && body.resolution === 'NONE') {
    throw badRequest('No refund is locked for resellable items. Choose Refund, Store credit, or Exchange.');
  }
  if (body.resolution === 'STORE_CREDIT' && !ret.order.membershipId) throw badRequest('Store credit needs a club account; choose a refund instead');
  const goods = ret.lines.reduce((s, l) => s + l.qty * l.orderLine.unitCents, 0);
  const ord = ret.order;
  const discountShare = ord.subtotalCents ? (ord.discountCents * goods) / ord.subtotalCents : 0;
  const taxable = ord.subtotalCents - ord.discountCents;
  const taxShare = taxable > 0 ? (ord.taxCents * (goods - discountShare)) / taxable : 0;
  const remaining = Math.max(0, ord.totalCents - ord.refundedCents);
  const refundCents = ['REFUND', 'STORE_CREDIT'].includes(body.resolution) ? Math.min(remaining, Math.round(goods - discountShare + taxShare)) : 0;
  if (['REFUND', 'STORE_CREDIT'].includes(body.resolution) && refundCents <= 0) throw badRequest('Nothing left to refund on this order.');
  const locationId = ord.locationId || (await defaultLocationId(req.club.id));

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'return:' + ret.id}))`;
    const curRet = await tx.returnRequest.findUnique({ where: { id: ret.id } });
    if (['APPROVED', 'REJECTED'].includes(curRet.status)) throw badRequest('This return has already been decided');
    const curOrder = await tx.order.findUnique({ where: { id: ret.orderId } });
    const curRemaining = Math.max(0, curOrder.totalCents - curOrder.refundedCents);
    const actualRefund = ['REFUND', 'STORE_CREDIT'].includes(body.resolution) ? Math.min(curRemaining, refundCents) : 0;
    if (['REFUND', 'STORE_CREDIT'].includes(body.resolution) && actualRefund <= 0) throw badRequest('Nothing left to refund on this order.');

    for (const l of ret.lines) {
      const variantId = l.orderLine.variantId;
      await move(tx, { clubId: req.club.id, variantId, locationId, qty: l.qty, reason: 'RETURN', ref, note: body.condition, userId: req.user.id });
      if (body.condition === 'DAMAGED' || body.condition === 'DEFECTIVE') {
        await move(tx, { clubId: req.club.id, variantId, locationId, qty: -l.qty, reason: 'DAMAGE', ref, userId: req.user.id });
        await tx.damageLog.create({
          data: {
            clubId: req.club.id, variantId, qty: l.qty, userId: req.user.id,
            cause: (body.condition === 'DEFECTIVE' ? 'Manufacturer defect' : 'Damaged') + ' · return ' + ref,
            outcome: body.condition === 'DEFECTIVE' ? 'VENDOR_CLAIM' : 'WRITE_OFF',
            costCents: (l.orderLine.variant.costCents || 0) * l.qty
          }
        });
      }
    }
    if (body.resolution === 'REFUND' && actualRefund > 0) {
      const paidNonCredit = Math.max(0, curOrder.totalCents - (curOrder.storeCreditCents || 0));
      const log = Array.isArray(curOrder.refundLog) ? curOrder.refundLog : [];
      const prevNonCredit = log.reduce((s, e) => s + ((e.cashCents || 0) + (e.cardCents || 0) + (e.upiCents || 0) + (e.accountCents || 0)), 0);
      const nonCreditShare = Math.min(actualRefund, Math.max(0, paidNonCredit - prevNonCredit));
      const creditShare = actualRefund - nonCreditShare;

      let cashCents = 0, cardCents = 0, upiCents = 0, accountCents = 0;
      if (nonCreditShare > 0 && ['PAID', 'PARTIALLY_REFUNDED'].includes(curOrder.paymentStatus)) {
        const parts = Array.isArray(curOrder.payments) && curOrder.payments.length ? curOrder.payments : [{ method: curOrder.paymentMethod, cents: paidNonCredit }];
        const partsTotal = parts.reduce((s, p) => s + p.cents, 0) || 1;
        let alloc = 0;
        for (const [i, p] of parts.entries()) {
          const share = i === parts.length - 1 ? nonCreditShare - alloc : Math.round((nonCreditShare * p.cents) / partsTotal);
          alloc += share;
          if (share <= 0) continue;
          if (p.method === 'ACCOUNT' && curOrder.membershipId) {
            await tx.accountEntry.create({ data: { membershipId: curOrder.membershipId, amountCents: -share, description: 'Refund ' + ref, orderId: curOrder.id } });
            await tx.membership.update({ where: { id: curOrder.membershipId }, data: { balanceCents: { decrement: share } } });
            accountCents += share;
          } else if (p.method === 'CARD') {
            await payments.refund({ paymentRef: curOrder.paymentRef, amountCents: share });
            cardCents += share;
          } else if (p.method === 'CASH') {
            cashCents += share;
          } else if (p.method === 'UPI') {
            upiCents += share;
          }
        }
      }
      if (creditShare > 0 && curOrder.membershipId) {
        await tx.membership.update({ where: { id: curOrder.membershipId }, data: { storeCreditCents: { increment: creditShare } } });
      }
      const refunded = curOrder.refundedCents + actualRefund;
      await tx.order.update({
        where: { id: curOrder.id },
        data: {
          refundedCents: refunded,
          paymentStatus: refunded >= curOrder.totalCents ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
          refundLog: [...log, { lines: ret.lines.map((l) => ({ lineId: l.orderLineId, qty: l.qty })), cents: actualRefund, cashCents, cardCents, upiCents, accountCents, storeCreditCents: creditShare, reason: ref, restock: body.condition !== 'DAMAGED' && body.condition !== 'DEFECTIVE', at: new Date().toISOString() }]
        }
      });
    }
    if (body.resolution === 'STORE_CREDIT' && curOrder.membershipId) {
      await tx.membership.update({ where: { id: curOrder.membershipId }, data: { storeCreditCents: { increment: actualRefund } } });
    }
    await tx.returnRequest.update({ where: { id: ret.id }, data: { status: 'APPROVED', condition: body.condition, resolution: body.resolution, refundCents: actualRefund, decidedAt: new Date(), note: body.note ?? ret.note } });
    const moneyFmt = actualRefund ? ` · ${new Intl.NumberFormat('en-US', { style: 'currency', currency: req.club.currency }).format(actualRefund / 100)} ${body.resolution === 'REFUND' ? 'refunded' : 'store credit'}` : '';
    await event(tx, ret.orderId, `Return ${ref} approved (${body.resolution.toLowerCase().replace('_', ' ')})${moneyFmt}`, req.actorKind, actorName(req));
  });
  await notifyUser(ret.order.customerId, { kind: 'return', title: `Return ${ref} was approved`, body: body.resolution === 'REFUND' ? 'Your refund is on its way.' : body.resolution === 'STORE_CREDIT' ? 'Store credit was added to your club account.' : body.resolution === 'EXCHANGE' ? 'The club will arrange your exchange.' : null, link: '/me/orders/' + ret.orderId });
  await audit(req, { clubId: req.club.id, action: 'return.approved', target: ref, data: { condition: body.condition, resolution: body.resolution, refundCents } });
  res.json({ ok: true, refundCents });
});

// ---------- Damaged stock ----------
r.get('/damages', async (req, res) => {
  res.json(await prisma.damageLog.findMany({
    where: { clubId: req.club.id }, orderBy: { createdAt: 'desc' }, take: 200,
    include: { variant: { select: { sku: true, product: { select: { name: true } } } } }
  }));
});

r.post('/damages', manage, async (req, res) => {
  const body = parse(z.object({
    variantId: z.string(),
    qty: z.number().int().positive(),
    cause: z.string().trim().min(3, 'Say what happened'),
    outcome: z.enum(['WRITE_OFF', 'VENDOR_CLAIM', 'CARRIER_CLAIM']),
    locationId: z.string().optional()
  }), req.body);
  const v = await prisma.variant.findFirst({ where: { id: body.variantId, clubId: req.club.id } });
  if (!v) throw notFound('Variant not found');
  const locationId = await requireClubLocation(req.club.id, body.locationId, prisma, staffVenueLocationId(req));
  const log = await prisma.$transaction(async (tx) => {
    await move(tx, { clubId: req.club.id, variantId: v.id, locationId, qty: -body.qty, reason: 'DAMAGE', note: body.cause, userId: req.user.id });
    return tx.damageLog.create({ data: { clubId: req.club.id, variantId: v.id, qty: body.qty, cause: body.cause, outcome: body.outcome, costCents: (v.costCents || 0) * body.qty, userId: req.user.id } });
  });
  await audit(req, { clubId: req.club.id, action: 'stock.damaged', target: v.sku, data: body });
  res.status(201).json(log);
});

export default r;
