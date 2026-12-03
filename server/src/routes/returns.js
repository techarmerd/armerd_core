import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest } from '../lib/http.js';
import { roles, actorName } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { defaultLocationId, move } from '../lib/stock.js';
import { payments } from '../lib/payments.js';
import { notify } from '../lib/notify.js';
import { notifyUser } from '../lib/notifyUser.js';
import { event } from '../lib/orders.js';
import { orderNo, returnNo, taxFor } from '../lib/money.js';

const r = Router({ mergeParams: true });
const manage = roles('OWNER', 'STAFF');

const returnInclude = {
  lines: { include: { orderLine: { include: { variant: { select: { sku: true, costCents: true } } } } } },
  order: { select: { id: true, seq: true, paymentMethod: true, paymentStatus: true, customerName: true, membershipId: true, paymentRef: true, totalCents: true, refundedCents: true, customer: { select: { name: true, email: true, phone: true } } } }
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

  if (body.resolution === 'STORE_CREDIT' && !ret.order.membershipId) throw badRequest('Store credit needs a club account; choose a refund instead');
  const goods = ret.lines.reduce((s, l) => s + l.qty * l.orderLine.unitCents, 0);
  const refundCents = ['REFUND', 'STORE_CREDIT'].includes(body.resolution) ? goods + taxFor(goods, req.club.taxRateBps) : 0;
  const locationId = await defaultLocationId(req.club.id);

  await prisma.$transaction(async (tx) => {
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
    if (body.resolution === 'REFUND' && refundCents > 0) {
      if (ret.order.paymentMethod === 'ACCOUNT' && ret.order.membershipId) {
        await tx.accountEntry.create({ data: { membershipId: ret.order.membershipId, amountCents: -refundCents, description: 'Refund ' + ref, orderId: ret.orderId } });
        await tx.membership.update({ where: { id: ret.order.membershipId }, data: { balanceCents: { decrement: refundCents } } });
      } else if (ret.order.paymentStatus === 'PAID') {
        await payments.refund({ paymentRef: ret.order.paymentRef, amountCents: refundCents });
      }
      const refunded = ret.order.refundedCents + refundCents;
      await tx.order.update({ where: { id: ret.orderId }, data: { refundedCents: refunded, paymentStatus: refunded >= ret.order.totalCents ? 'REFUNDED' : 'PARTIALLY_REFUNDED' } });
    }
    if (body.resolution === 'STORE_CREDIT' && ret.order.membershipId) {
      await tx.membership.update({ where: { id: ret.order.membershipId }, data: { storeCreditCents: { increment: refundCents } } });
    }
    await tx.returnRequest.update({ where: { id: ret.id }, data: { status: 'APPROVED', condition: body.condition, resolution: body.resolution, refundCents, decidedAt: new Date(), note: body.note ?? ret.note } });
    const money = refundCents ? ` · $${(refundCents / 100).toFixed(2)} ${body.resolution === 'REFUND' ? 'refunded' : 'store credit'}` : '';
    await event(tx, ret.orderId, `Return ${ref} approved (${body.resolution.toLowerCase().replace('_', ' ')})${money}`, req.actorKind, actorName(req));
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
  const locationId = body.locationId || (await defaultLocationId(req.club.id));
  const log = await prisma.$transaction(async (tx) => {
    await move(tx, { clubId: req.club.id, variantId: v.id, locationId, qty: -body.qty, reason: 'DAMAGE', note: body.cause, userId: req.user.id });
    return tx.damageLog.create({ data: { clubId: req.club.id, variantId: v.id, qty: body.qty, cause: body.cause, outcome: body.outcome, costCents: (v.costCents || 0) * body.qty, userId: req.user.id } });
  });
  await audit(req, { clubId: req.club.id, action: 'stock.damaged', target: v.sku, data: body });
  res.status(201).json(log);
});

export default r;
