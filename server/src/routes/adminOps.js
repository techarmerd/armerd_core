import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest } from '../lib/http.js';
import { needs } from '../lib/perms.js';
import { audit } from '../lib/audit.js';
import { fxRates, toInr } from '../lib/fx.js';
import { orderNo, returnNo } from '../lib/money.js';

import { getMarketplace, setMarketplace } from '../lib/marketplace.js';
import { config } from '../lib/config.js';

const r = Router();
const reason = (req) => {
  if (!req.adminReason || String(req.adminReason).trim().length < 3) throw badRequest('Give a reason; it is kept in the audit log');
  return String(req.adminReason).trim();
};

// ================= Delivery economics =================
// Armerd collects the delivery fee on every delivery order and pays riders for finished trips. The gap is
// delivery margin; batching is what keeps it positive.
r.get('/finance/delivery', async (req, res) => {
  const m = /^(\d{4})-(\d{2})$/.exec(String(req.query.period || ''));
  const now = new Date();
  const start = m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  const [orders, batches, markets, fx] = await Promise.all([
    prisma.order.findMany({ where: { fulfilment: 'SHIP', channel: 'ONLINE', status: { not: 'CANCELLED' }, createdAt: { gte: start, lt: end } }, select: { shipCents: true, club: { select: { country: true, currency: true } } } }),
    prisma.deliveryBatch.findMany({ where: { status: 'DONE', completedAt: { gte: start, lt: end } }, select: { country: true, currency: true, riderPayCents: true, soloPayCents: true, routeMiles: true, soloMiles: true, deliveries: { select: { status: true } } } }),
    prisma.market.findMany(),
    fxRates()
  ]);
  const rows = {};
  const row = (code, currency) => (rows[code] ||= { country: code, currency, orders: 0, feeCents: 0, trips: 0, deliveries: 0, riderPayCents: 0, soloPayCents: 0, miles: 0, soloMiles: 0 });
  for (const o of orders) { const x = row(o.club.country, o.club.currency); x.orders++; x.feeCents += o.shipCents; }
  for (const b of batches) { const x = row(b.country, b.currency); x.trips++; x.deliveries += b.deliveries.filter((d) => d.status === 'DELIVERED').length; x.riderPayCents += b.riderPayCents; x.soloPayCents += b.soloPayCents; x.miles += b.routeMiles; x.soloMiles += b.soloMiles; }
  const name = Object.fromEntries(markets.map((k) => [k.code, k.name]));
  const out = Object.values(rows).map((x) => ({ ...x, name: name[x.country] || x.country, marginCents: x.feeCents - x.riderPayCents, savedPayCents: Math.max(0, x.soloPayCents - x.riderPayCents), feeInrCents: toInr(x.feeCents, x.currency, fx), riderPayInrCents: toInr(x.riderPayCents, x.currency, fx), marginInrCents: toInr(x.feeCents - x.riderPayCents, x.currency, fx), savedPayInrCents: toInr(Math.max(0, x.soloPayCents - x.riderPayCents), x.currency, fx) }));
  const sum = (f) => out.reduce((s, x) => s + x[f], 0);
  res.json({ period: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`, rows: out, totals: { orders: sum('orders'), deliveries: sum('deliveries'), feeInrCents: sum('feeInrCents'), riderPayInrCents: sum('riderPayInrCents'), marginInrCents: sum('marginInrCents'), savedPayInrCents: sum('savedPayInrCents') } });
});

// Finished trips not yet in a payout, per rider.
r.get('/finance/rider-accruals', async (_req, res) => {
  const batches = await prisma.deliveryBatch.findMany({ where: { status: 'DONE', riderId: { not: null }, riderPayoutId: null }, include: { rider: { include: { user: { select: { name: true, email: true } } } }, deliveries: { select: { status: true } } } });
  const by = {};
  for (const b of batches) {
    const x = (by[b.riderId] ||= { riderId: b.riderId, name: b.rider.user.name, email: b.rider.user.email, country: b.rider.country, currency: b.currency, trips: 0, deliveries: 0, amountCents: 0 });
    x.trips++; x.deliveries += b.deliveries.filter((d) => d.status === 'DELIVERED').length; x.amountCents += b.riderPayCents;
  }
  res.json(Object.values(by).sort((a, b) => b.amountCents - a.amountCents));
});

r.get('/finance/rider-payouts', async (req, res) => {
  const where = req.query.status ? { status: String(req.query.status) } : {};
  const rows = await prisma.riderPayout.findMany({ where, orderBy: { createdAt: 'desc' }, take: 200, include: { rider: { include: { user: { select: { name: true, email: true } } } } } });
  res.json(rows.map((p) => ({ id: p.id, rider: p.rider.user.name, email: p.rider.user.email, currency: p.currency, trips: p.trips, deliveries: p.deliveries, amountCents: p.amountCents, periodStart: p.periodStart, periodEnd: p.periodEnd, status: p.status, paidAt: p.paidAt })));
});

// Bundle every rider's unpaid finished trips into one payout each.
r.post('/finance/rider-payouts/generate', needs('finance'), async (req, res) => {
  const why = reason(req);
  const batches = await prisma.deliveryBatch.findMany({ where: { status: 'DONE', riderId: { not: null }, riderPayoutId: null }, include: { deliveries: { select: { status: true } } } });
  const by = {};
  for (const b of batches) (by[b.riderId + '|' + b.currency] ||= []).push(b);
  let made = 0;
  for (const list of Object.values(by)) {
    const amountCents = list.reduce((s, b) => s + b.riderPayCents, 0);
    if (amountCents <= 0) continue;
    const times = list.map((b) => (b.completedAt || b.createdAt).getTime());
    const p = await prisma.riderPayout.create({ data: { riderId: list[0].riderId, currency: list[0].currency, trips: list.length, deliveries: list.reduce((s, b) => s + b.deliveries.filter((d) => d.status === 'DELIVERED').length, 0), amountCents, periodStart: new Date(Math.min(...times)), periodEnd: new Date(Math.max(...times)) } });
    await prisma.deliveryBatch.updateMany({ where: { id: { in: list.map((b) => b.id) } }, data: { riderPayoutId: p.id } });
    made++;
  }
  await audit(req, { action: 'admin.rider_payouts_generated', target: String(made), data: { reason: why } });
  res.json({ made });
});

r.post('/finance/rider-payouts/:id/pay', needs('finance'), async (req, res) => {
  const why = reason(req);
  const p = await prisma.riderPayout.findUnique({ where: { id: req.params.id }, include: { rider: { include: { user: true } } } });
  if (!p) throw notFound('Payout not found');
  if (p.status === 'PAID') throw badRequest('Already paid.');
  await prisma.riderPayout.update({ where: { id: p.id }, data: { status: 'PAID', paidAt: new Date() } });
  await audit(req, { action: 'admin.rider_payout_paid', target: p.rider.user.email, data: { amountCents: p.amountCents, currency: p.currency, reason: why } });
  res.json({ ok: true });
});

// ================= Returns across all clubs =================
r.get('/returns', async (req, res) => {
  const where = req.query.status ? { status: String(req.query.status) } : {};
  const rows = await prisma.returnRequest.findMany({
    where, orderBy: { createdAt: 'desc' }, take: 200,
    include: { club: { select: { id: true, name: true, currency: true } }, order: { select: { id: true, seq: true, customerName: true } }, lines: true }
  });
  const counts = await prisma.returnRequest.groupBy({ by: ['status'], _count: { _all: true } });
  res.json({
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count._all])),
    returns: rows.map((x) => ({ id: x.id, number: returnNo(x.seq), status: x.status, reason: x.reason, note: x.note, resolution: x.resolution, preferred: x.preferred, refundCents: x.refundCents, createdAt: x.createdAt, decidedAt: x.decidedAt, items: x.lines.reduce((s, l) => s + (l.qty || 0), 0), club: x.club, order: { id: x.order.id, number: orderNo(x.order.seq), customer: x.order.customerName } }))
  });
});

// ================= Announcements =================
const AUDIENCES = { players: 'Players', clubs: 'Club teams', riders: 'Delivery partners', all: 'Everyone' };
const MAX_AUDIENCE = 20000;

async function audienceIds(audience, country) {
  const ids = new Set();
  if (audience === 'players' || audience === 'all') {
    for (const u of await prisma.user.findMany({ where: { isAdmin: false, suspended: false, staff: { none: {} }, rider: null }, select: { id: true } })) ids.add(u.id);
  }
  if (audience === 'clubs' || audience === 'all') {
    for (const s of await prisma.clubStaff.findMany({ where: { ...(country && { club: { country } }), user: { suspended: false } }, select: { userId: true } })) ids.add(s.userId);
  }
  if (audience === 'riders' || audience === 'all') {
    for (const x of await prisma.rider.findMany({ where: { status: 'ACTIVE', ...(country && { country }) }, select: { userId: true } })) ids.add(x.userId);
  }
  return [...ids];
}

r.get('/announcements', async (_req, res) => {
  const rows = await prisma.auditLog.findMany({ where: { action: 'admin.announcement' }, orderBy: { createdAt: 'desc' }, take: 30, include: { actor: { select: { name: true } } } });
  res.json(rows.map((a) => ({ id: a.id, createdAt: a.createdAt, by: a.actor?.name || 'Armerd', ...(a.data || {}) })));
});

const announceSchema = z.object({
  audience: z.enum(['players', 'clubs', 'riders', 'all']), country: z.string().length(2).optional(),
  title: z.string().trim().min(3).max(120), body: z.string().trim().max(600).optional(), preview: z.boolean().optional()
});
r.post('/announcements', needs('users'), async (req, res) => {
  const b = parse(announceSchema, req.body);
  const country = b.audience === 'players' ? undefined : b.country?.toUpperCase();
  const ids = await audienceIds(b.audience, country);
  if (b.preview) return res.json({ recipients: ids.length });
  if (!ids.length) throw badRequest('No one matches that audience.');
  if (ids.length > MAX_AUDIENCE) throw badRequest('That audience is too large to send at once. Narrow it by country.');
  await prisma.notification.createMany({ data: ids.map((userId) => ({ userId, kind: 'account', title: b.title, body: b.body || null, link: null })) });
  await audit(req, { action: 'admin.announcement', target: AUDIENCES[b.audience] + (country ? ' · ' + country : ''), data: { audience: b.audience, country: country || null, title: b.title, body: b.body || null, recipients: ids.length } });
  res.status(201).json({ recipients: ids.length });
});

// ================= Marketplace launch =================
// Whether players can browse and order yet, and how ready the platform is. Opening is the admin's call.
r.get('/marketplace', async (_req, res) => {
  const [m, live, riders, waitlist, recent] = await Promise.all([
    getMarketplace(),
    prisma.club.count({ where: { status: 'LIVE' } }),
    prisma.rider.count({ where: { status: 'ACTIVE' } }),
    prisma.waitlist.count(),
    prisma.waitlist.findMany({ orderBy: { createdAt: 'desc' }, take: 10 })
  ]);
  const withProducts = await prisma.club.count({ where: { status: 'LIVE', products: { some: { archived: false } } } });
  res.json({
    open: m.open, targetClubs: m.targetClubs, liveClubs: live, waitlist, recentSignups: recent,
    readiness: [
      { key: 'clubs', label: `${m.targetClubs} clubs live`, ok: live >= m.targetClubs, detail: `${live} live, ${withProducts} of them with products listed` },
      { key: 'payments', label: 'Online card payment connected', ok: config.payments !== 'off', detail: config.payments === 'off' ? 'Payments are off (PAYMENTS=off). Card payment and home delivery stay closed.' : 'Payments are on' },
      { key: 'riders', label: 'Delivery partners approved', ok: riders > 0, detail: `${riders} active rider${riders === 1 ? '' : 's'}` },
      { key: 'legal', label: 'Terms, privacy and refund policy published', ok: null, detail: 'Not tracked here. Confirm before you open.' }
    ]
  });
});

r.put('/marketplace', needs('settings'), async (req, res) => {
  const why = reason(req);
  const b = parse(z.object({ open: z.boolean().optional(), targetClubs: z.number().int().min(1).max(10000).optional() }), req.body);
  const before = await getMarketplace();
  await setMarketplace(b);
  await audit(req, { action: b.open === undefined ? 'admin.marketplace_target' : b.open ? 'admin.marketplace_opened' : 'admin.marketplace_closed', target: 'Marketplace', data: { before, after: b, reason: why } });
  res.json({ ok: true });
});

// ================= Search =================
r.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ clubs: [], users: [], orders: [] });
  const num = /^(?:a-?)?(\d{1,8})$/i.exec(q);
  const [clubs, users, orders] = await Promise.all([
    prisma.club.findMany({ where: { OR: [{ name: { contains: q, mode: 'insensitive' } }, { city: { contains: q, mode: 'insensitive' } }, { slug: { contains: q, mode: 'insensitive' } }, { postcode: { contains: q, mode: 'insensitive' } }] }, take: 8, select: { id: true, name: true, city: true, country: true, status: true } }),
    prisma.user.findMany({ where: { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }, { phone: { contains: q } }] }, take: 8, select: { id: true, name: true, email: true, isAdmin: true, rider: { select: { id: true } }, staff: { select: { role: true } } } }),
    prisma.order.findMany({ where: { OR: [...(num ? [{ seq: Number(num[1]) }] : []), { customerName: { contains: q, mode: 'insensitive' } }] }, take: 8, orderBy: { createdAt: 'desc' }, select: { id: true, seq: true, customerName: true, status: true, club: { select: { name: true } } } })
  ]);
  res.json({
    clubs,
    users: users.map((u) => ({ id: u.id, name: u.name, email: u.email, type: u.isAdmin ? 'Armerd team' : u.rider ? 'Delivery partner' : u.staff.some((s) => s.role === 'OWNER') ? 'Club admin' : u.staff.length ? 'Front desk' : 'Player' })),
    orders: orders.map((o) => ({ id: o.id, number: orderNo(o.seq), customer: o.customerName, club: o.club.name, status: o.status }))
  });
});

export default r;
