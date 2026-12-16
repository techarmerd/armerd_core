import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest, forbidden } from '../lib/http.js';
import { getClubModules, requireModule } from '../lib/features.js';
import { roles, actorName, staffVenueLocationId, venueOverrides } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { defaultLocationId, requireClubLocation } from '../lib/stock.js';
import { createOrder } from '../lib/checkout.js';
import { printData } from '../lib/receipts.js';
import { renderEscpos } from '../lib/escpos.js';
import { advanceOrder, cancelOrder, orderInclude, presentOrder } from '../lib/orders.js';

const r = Router({ mergeParams: true });

// ---------- POS ----------
const saleSchema = z.object({
  locationId: z.string().optional(),
  membershipId: z.string().optional().nullable(),
  customerName: z.string().trim().optional(),
  stringJobId: z.string().optional(),
  paymentMethod: z.enum(['CARD', 'CASH', 'UPI']),
  useStoreCredit: z.boolean().optional(),
  discount: z.object({ percent: z.number().min(0).max(100).optional(), cents: z.number().int().min(0).optional(), reason: z.string().trim().max(60).optional() }).refine((d) => d.percent != null || d.cents != null, 'Enter a discount').optional(),
  lines: z.array(z.object({
    variantId: z.string(),
    qty: z.number().int().positive(),
    unitCents: z.number().int().min(0).max(100000000).optional(),
    stringing: z.object({ stringName: z.string().min(1), tension: z.string().min(1), stringVariantId: z.string().optional(), metres: z.number().int().min(0).optional() }).optional()
  })).min(1, 'The cart is empty')
});

r.post('/pos/sale', roles('OWNER', 'STAFF'), async (req, res) => {
  const body = parse(saleSchema, req.body);
  const mods = await getClubModules();
  if (!mods.members && (body.membershipId || body.useStoreCredit)) {
    throw forbidden('Members & billing is currently locked.');
  }
  const lockedLocId = staffVenueLocationId(req);
  const locationId = await requireClubLocation(req.club.id, body.locationId, prisma, lockedLocId);
  let membership = null;
  if (body.membershipId) {
    membership = await prisma.membership.findFirst({ where: { id: body.membershipId, clubId: req.club.id } });
    if (!membership) throw badRequest('Member not found');
  }
  const posClub = req.venue ? venueOverrides(req.club, req.venue) : req.club;
  const order = await prisma.$transaction((tx) => createOrder(tx, {
    club: posClub, channel: 'POS', fulfilment: 'IN_STORE', paymentMethod: body.paymentMethod,
    membership, customer: membership?.userId ? { id: membership.userId, name: membership.name } : null,
    customerName: body.customerName || membership?.name, locationId, strictLocation: !!lockedLocId, lines: body.lines,
    stringJobId: body.stringJobId,
    useStoreCredit: body.useStoreCredit,
    manualDiscount: body.discount,
    staffMaxDiscountPct: req.staff?.role === 'OWNER' ? null : req.club.maxStaffDiscountPct,
    actorKind: req.actorKind, actorName: actorName(req), userId: req.user.id
  }), { timeout: 20000, maxWait: 10000 });
  const full = await prisma.order.findUnique({ where: { id: order.id }, include: orderInclude });
  res.status(201).json(presentOrder(full));
});

r.get('/pos/members', requireModule('members'), async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  res.json(await prisma.membership.findMany({
    where: { clubId: req.club.id, isMember: true, OR: [{ name: { contains: q, mode: 'insensitive' } }, { memberNo: { contains: q, mode: 'insensitive' } }] },
    take: 8
  }));
});

// ---------- Orders ----------
r.get('/orders', requireModule('orders'), async (req, res) => {
  const { status, channel, q } = req.query;
  const where = { clubId: req.club.id };
  if (status === 'OPEN') where.status = { in: ['NEW', 'PICKING', 'READY', 'SHIPPED'] };
  else if (status) where.status = String(status);
  if (channel) where.channel = String(channel);
  if (q) where.OR = [{ customerName: { contains: String(q), mode: 'insensitive' } }, ...(Number(String(q).replace(/\D/g, '')) ? [{ seq: Number(String(q).replace(/\D/g, '')) }] : [])];
  const [orders, counts] = await Promise.all([
    prisma.order.findMany({ where, include: orderInclude, orderBy: { createdAt: status === 'COMPLETED' ? 'desc' : 'asc' }, take: 200 }),
    prisma.order.groupBy({ by: ['status'], where: { clubId: req.club.id, channel: 'ONLINE' }, _count: { _all: true } })
  ]);
  res.json({ orders: orders.map(presentOrder), counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])) });
});

r.get('/orders/:id', requireModule('orders'), async (req, res) => {
  const o = await prisma.order.findFirst({ where: { id: req.params.id, clubId: req.club.id }, include: orderInclude });
  if (!o) throw notFound('Order not found');
  res.json(presentOrder(o));
});

// The data behind the receipt and the packing slip (see lib/receipts.js). Same access as the order itself.
// ?format=escpos&doc=receipt|slip&paper=58|80 returns the same document as printer bytes (base64) plus a text preview,
// ready to send to a Bluetooth or USB thermal printer. See lib/escpos.js.
r.get('/orders/:id/print', async (req, res) => {
  const d = await printData(req.params.id, req.club.id);
  if (!d) throw notFound('Order not found');
  if (req.query.format !== 'escpos') return res.json(d);
  const doc = req.query.doc === 'slip' ? 'slip' : 'receipt';
  const paper = Number(req.query.paper || 80);
  if (![58, 80].includes(paper)) throw badRequest('Paper must be 58 or 80 (mm).');
  if (doc === 'slip' && !d.delivery) throw badRequest('A packing slip is only for delivery orders.');
  const { bytes, preview, width } = renderEscpos(doc, d, paper);
  res.json({ doc, paper, columns: width, base64: bytes.toString('base64'), preview });
});

r.post('/orders/:id/advance', requireModule('orders'), async (req, res) => {
  const body = parse(z.object({ collectWith: z.enum(['CARD', 'CASH', 'UPI', 'ACCOUNT']).optional(), note: z.string().optional(), pickupCode: z.string().max(20).optional(), riderPin: z.string().max(10).optional(), manualReason: z.string().max(200).optional() }), req.body || {});
  const o = await prisma.order.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!o) throw notFound('Order not found');
  await advanceOrder(o.id, { actorKind: req.actorKind, actorName: actorName(req), ...body, canOverride: req.staff?.role === 'OWNER' });
  await audit(req, { clubId: req.club.id, action: 'order.advanced', target: o.id });
  const full = await prisma.order.findUnique({ where: { id: o.id }, include: orderInclude });
  res.json(presentOrder(full));
});

r.post('/orders/:id/cancel', requireModule('orders'), roles('OWNER', 'STAFF'), async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().trim().min(3, 'Give a reason') }), req.body);
  const o = await prisma.order.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!o) throw notFound('Order not found');
  await cancelOrder(o.id, { actorKind: req.actorKind, actorName: actorName(req), reason, userId: req.user.id });
  await audit(req, { clubId: req.club.id, action: 'order.cancelled', target: o.id, data: { reason } });
  const full = await prisma.order.findUnique({ where: { id: o.id }, include: orderInclude });
  res.json(presentOrder(full));
});

export default r;
