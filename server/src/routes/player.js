import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest, HttpError } from '../lib/http.js';
import { requireAuth, signToken } from '../lib/auth.js';
import { stockFor } from '../lib/stock.js';
import { getDisabledMarkets, isClubMarketEnabled } from '../lib/markets.js';
import { cancelOrder, cancelability, orderInclude, playerInclude, presentOrder, playerOrder } from '../lib/orders.js';
import { DEFAULT_PREFS, prefsOf } from '../lib/notifyUser.js';

// Everything a signed-in player does to their own account and orders, beyond browsing and checkout:
// cancelling, reordering, profile, password, saved addresses, notification preferences and the inbox.
const r = Router();
r.use(requireAuth);

const optText = (o) => Object.values(o || {}).join(' · ');

// ================= Orders: list, cancel, reorder =================
// Replaces the plain list: tabs, search, club filter and paging. `counts` feeds the tab badges.
export async function listOrders(req, res) {
  const { tab = 'all', q, club } = req.query;
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const mine = { customerId: req.user.id };
  const OPEN = ['NEW', 'PICKING', 'READY', 'SHIPPED'];
  const tabWhere = {
    open: { status: { in: OPEN } }, past: { status: 'COMPLETED' }, cancelled: { status: 'CANCELLED' },
    returns: { returns: { some: {} } }, all: {}
  }[tab] || {};
  const where = { ...mine, ...tabWhere };
  if (club) where.club = { slug: String(club) };
  if (q) {
    const text = String(q).trim();
    const n = Number(text.replace(/\D/g, ''));
    where.OR = [
      { lines: { some: { name: { contains: text, mode: 'insensitive' } } } },
      { club: { name: { contains: text, mode: 'insensitive' } } },
      ...(n ? [{ seq: n }] : [])
    ];
  }
  const [total, orders, all, open, past, cancelled, returns, clubs] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({ where, include: playerInclude, omit: { pickupCode: false }, orderBy: { createdAt: 'desc' }, skip: offset, take: limit }),
    prisma.order.count({ where: mine }),
    prisma.order.count({ where: { ...mine, status: { in: OPEN } } }),
    prisma.order.count({ where: { ...mine, status: 'COMPLETED' } }),
    prisma.order.count({ where: { ...mine, status: 'CANCELLED' } }),
    prisma.order.count({ where: { ...mine, returns: { some: {} } } }),
    prisma.order.findMany({ where: mine, distinct: ['clubId'], select: { club: { select: { slug: true, name: true } } } })
  ]);
  res.json({
    total, counts: { all, open, past, cancelled, returns }, clubs: clubs.map((c) => c.club),
    orders: orders.map((o) => ({ ...playerOrder(o), cancel: cancelability(o) }))
  });
}

const cancelSchema = z.object({ reason: z.string().trim().min(2, 'Tell the club why').max(200) });
r.post('/orders/:id/cancel', async (req, res) => {
  const { reason } = parse(cancelSchema, req.body);
  const o = await prisma.order.findFirst({ where: { id: req.params.id, customerId: req.user.id }, include: orderInclude });
  if (!o) throw notFound('Order not found');
  const can = cancelability(o);
  if (!can.ok) throw badRequest(can.reason || 'This order can no longer be cancelled.');
  await cancelOrder(o.id, { actorKind: 'PLAYER', actorName: req.user.name, reason, userId: req.user.id });
  const fresh = await prisma.order.findUnique({ where: { id: o.id }, include: orderInclude });
  res.json({ ...presentOrder(fresh), cancel: cancelability(fresh) }); // cancelled orders have no code to show
});

// Turns order lines into cart lines at today's price, for whatever is still sold and in stock.
async function cartLinesFrom(orders, { limit = 50 } = {}) {
  const off = await getDisabledMarkets();
  const wanted = [];
  for (const o of orders) {
    if (o.club.status !== 'LIVE' || !isClubMarketEnabled(o.club, off)) continue;
    for (const l of o.lines) if (l.variant && !l.variant.isService && !l.stringJobId) wanted.push({ o, l });
  }
  const stockByClub = {};
  for (const clubId of new Set(wanted.map((w) => w.o.clubId))) {
    stockByClub[clubId] = await stockFor(clubId, wanted.filter((w) => w.o.clubId === clubId).map((w) => w.l.variantId));
  }
  const lines = [], unavailable = [], seen = new Set();
  for (const { o, l } of wanted) {
    if (seen.has(l.variantId)) continue;
    seen.add(l.variantId);
    const v = l.variant;
    const have = stockByClub[o.clubId]?.[v.id]?.total ?? 0;
    if (v.product.archived || !v.product.sellOnline) { unavailable.push({ name: l.name, reason: 'No longer sold' }); continue; }
    if (have < 1) { unavailable.push({ name: l.name, reason: 'Out of stock' }); continue; }
    lines.push({
      variantId: v.id, qty: Math.min(l.qty, have), name: v.product.name, brand: v.product.brand, options: optText(v.options),
      priceCents: v.priceCents, currency: o.club.currency, productId: v.productId, inStock: have,
      clubSlug: o.club.slug, clubName: o.club.name, lastBoughtAt: o.createdAt, sport: v.product.sport, category: v.product.category
    });
    if (lines.length >= limit) break;
  }
  return { lines, unavailable };
}
const reorderInclude = { club: true, lines: { include: { variant: { include: { product: true } } } } };

r.post('/orders/:id/reorder', async (req, res) => {
  const o = await prisma.order.findFirst({ where: { id: req.params.id, customerId: req.user.id }, include: reorderInclude });
  if (!o) throw notFound('Order not found');
  const out = await cartLinesFrom([o]);
  const strung = o.lines.some((l) => l.stringJobId);
  res.json({ ...out, note: strung ? 'Stringing isn’t re-added automatically. Choose your string again on the product page.' : null });
});

// "Buy again": things the player has bought before that are still sold and in stock.
r.get('/reorder-items', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 8, 24);
  const orders = await prisma.order.findMany({ where: { customerId: req.user.id, status: 'COMPLETED' }, orderBy: { createdAt: 'desc' }, take: 20, include: reorderInclude });
  const { lines } = await cartLinesFrom(orders, { limit });
  res.json(lines.map((l) => ({ ...l, qty: 1 })));
});

// ================= Profile =================
const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(80).optional(),
  phone: z.string().trim().max(30).nullable().optional()
});
r.patch('/profile', async (req, res) => {
  const b = parse(profileSchema, req.body);
  const u = await prisma.user.update({ where: { id: req.user.id }, data: { ...(b.name && { name: b.name }), ...('phone' in b && { phone: b.phone || null }) } });
  if (b.name) await prisma.membership.updateMany({ where: { userId: req.user.id }, data: { name: b.name } });
  res.json({ id: u.id, name: u.name, email: u.email, phone: u.phone });
});

r.post('/email', async (req, res) => {
  const b = parse(z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email'), password: z.string() }), req.body);
  if (!(await bcrypt.compare(b.password, req.user.passwordHash))) throw new HttpError(403, 'Your password is incorrect');
  if (await prisma.user.findFirst({ where: { email: b.email, id: { not: req.user.id } } })) throw new HttpError(409, 'Another account already uses that email');
  const u = await prisma.user.update({ where: { id: req.user.id }, data: { email: b.email, tokenVersion: { increment: 1 } } });
  await prisma.membership.updateMany({ where: { userId: req.user.id }, data: { email: b.email } });
  res.json({ ok: true, email: b.email, token: signToken(u) });
});

r.post('/password', async (req, res) => {
  const b = parse(z.object({ currentPassword: z.string(), newPassword: z.string().min(8, 'Use at least 8 characters') }), req.body);
  if (!(await bcrypt.compare(b.currentPassword, req.user.passwordHash))) throw new HttpError(403, 'Your current password is incorrect');
  if (b.currentPassword === b.newPassword) throw badRequest('Choose a password you haven’t used here');
  const u = await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash: await bcrypt.hash(b.newPassword, 10), tokenVersion: { increment: 1 } } });
  res.json({ ok: true, token: signToken(u) });
});

// ================= Saved addresses =================
const addressSchema = z.object({
  label: z.string().trim().min(1).max(30).default('Home'), line1: z.string().trim().min(3, 'Enter the street address'), city: z.string().trim().min(2, 'Enter the city'),
  postcode: z.string().trim().min(3, 'Enter the pincode'), country: z.string().trim().length(2, 'Choose the country').transform((s) => s.toUpperCase()), isDefault: z.boolean().default(false)
});

r.get('/addresses', async (req, res) => {
  res.json(await prisma.savedAddress.findMany({ where: { userId: req.user.id }, orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }] }));
});

r.post('/addresses', async (req, res) => {
  const b = parse(addressSchema, req.body);
  const count = await prisma.savedAddress.count({ where: { userId: req.user.id } });
  if (count >= 10) throw badRequest('You can save up to 10 addresses. Remove one first.');
  const makeDefault = b.isDefault || count === 0;
  if (makeDefault) await prisma.savedAddress.updateMany({ where: { userId: req.user.id }, data: { isDefault: false } });
  // Saving the same street + pincode again just updates it.
  const dupe = await prisma.savedAddress.findFirst({ where: { userId: req.user.id, line1: { equals: b.line1, mode: 'insensitive' }, postcode: { equals: b.postcode, mode: 'insensitive' } } });
  const row = dupe
    ? await prisma.savedAddress.update({ where: { id: dupe.id }, data: { ...b, isDefault: makeDefault || dupe.isDefault } })
    : await prisma.savedAddress.create({ data: { ...b, isDefault: makeDefault, userId: req.user.id } });
  res.status(201).json(row);
});

r.patch('/addresses/:id', async (req, res) => {
  const b = parse(addressSchema.partial(), req.body);
  const a = await prisma.savedAddress.findFirst({ where: { id: req.params.id, userId: req.user.id } });
  if (!a) throw notFound('Address not found');
  if (b.isDefault) await prisma.savedAddress.updateMany({ where: { userId: req.user.id }, data: { isDefault: false } });
  res.json(await prisma.savedAddress.update({ where: { id: a.id }, data: b }));
});

r.delete('/addresses/:id', async (req, res) => {
  const a = await prisma.savedAddress.findFirst({ where: { id: req.params.id, userId: req.user.id } });
  if (!a) throw notFound('Address not found');
  await prisma.savedAddress.delete({ where: { id: a.id } });
  if (a.isDefault) {
    const next = await prisma.savedAddress.findFirst({ where: { userId: req.user.id }, orderBy: { createdAt: 'asc' } });
    if (next) await prisma.savedAddress.update({ where: { id: next.id }, data: { isDefault: true } });
  }
  res.json({ ok: true });
});

// ================= Notification preferences + inbox =================
r.get('/preferences', (req, res) => res.json({ ...prefsOf(req.user), hasPhone: !!req.user.phone }));
r.put('/preferences', async (req, res) => {
  const b = parse(z.object({ email: z.boolean().optional(), sms: z.boolean().optional() }), req.body);
  if (b.sms && !req.user.phone) throw badRequest('Add your mobile number in your profile first.');
  const next = { ...DEFAULT_PREFS, ...prefsOf(req.user), ...b };
  await prisma.user.update({ where: { id: req.user.id }, data: { notifyPrefs: next } });
  res.json({ ...next, hasPhone: !!req.user.phone });
});

r.get('/notifications', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const [unread, items] = await Promise.all([
    prisma.notification.count({ where: { userId: req.user.id, readAt: null } }),
    prisma.notification.findMany({ where: { userId: req.user.id, ...(req.query.unread === '1' && { readAt: null }) }, orderBy: { createdAt: 'desc' }, take: limit })
  ]);
  res.json({ unread, items });
});

r.post('/notifications/read', async (req, res) => {
  const b = parse(z.object({ ids: z.array(z.string()).optional(), all: z.boolean().optional() }), req.body);
  await prisma.notification.updateMany({ where: { userId: req.user.id, readAt: null, ...(b.all ? {} : { id: { in: b.ids || [] } }) }, data: { readAt: new Date() } });
  res.json({ ok: true });
});

export default r;
