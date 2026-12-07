import { Router } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, badRequest, notFound } from '../lib/http.js';
import { roles, actorName } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { getSettings } from '../lib/settings.js';
import { computePeriod, weekStart, clubOrderRows } from '../lib/finance.js';
import { dayRangeUtc, localParts } from '../lib/storeStatus.js';
import { alertClub } from '../lib/clubAlerts.js';
import { refundCounterSale } from '../lib/refunds.js';
import { notifyUser } from '../lib/notifyUser.js';
import { toCsv, sendCsv } from '../lib/csv.js';
import { orderNo } from '../lib/money.js';
import { commissionFor } from '../lib/commission.js';
import { getClubModules, requireModule } from '../lib/features.js';

// Club back-office features beyond the basics: the alert bell, online-store controls, reports and payouts,
// the till (refunds, cash-up), promotions, product photos, member notes and messages, stringing history.
const r = Router({ mergeParams: true });
const ownerOnly = roles('OWNER');
const staff = roles('OWNER', 'STAFF');
const isOwner = (req) => req.staff?.role === 'OWNER';

// ================= Alerts (the bell) =================
r.get('/alerts', async (req, res) => {
  const [S, mods] = await Promise.all([getSettings(), getClubModules()]);
  // Orders that have waited too long are raised lazily, once each (when Orders & fulfilment is unlocked).
  if (mods.orders) {
    const late = await prisma.order.findMany({ where: { clubId: req.club.id, channel: 'ONLINE', status: { in: ['NEW', 'PICKING', 'READY'] }, createdAt: { lt: new Date(Date.now() - S.orderSlaHours * 3600000) } }, take: 20, orderBy: { createdAt: 'asc' } });
    for (const o of late) await alertClub(req.club.id, { kind: 'late', title: `${orderNo(o.seq)} is past the ${S.orderSlaHours} h target`, body: 'Online orders should be picked and ready within that time.', link: `/club/${req.club.id}/orders`, key: 'late:' + o.id });
  }
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const [unread, newOrders, items] = await Promise.all([
    prisma.clubAlert.count({ where: { clubId: req.club.id, readAt: null } }),
    mods.orders ? prisma.order.count({ where: { clubId: req.club.id, channel: 'ONLINE', status: 'NEW' } }) : 0,
    prisma.clubAlert.findMany({ where: { clubId: req.club.id, ...(req.query.unread === '1' && { readAt: null }) }, orderBy: { createdAt: 'desc' }, take: limit })
  ]);
  res.json({ unread, newOrders, items });
});

r.post('/alerts/read', async (req, res) => {
  const b = parse(z.object({ ids: z.array(z.string()).optional(), all: z.boolean().optional() }), req.body);
  await prisma.clubAlert.updateMany({ where: { clubId: req.club.id, readAt: null, ...(b.all ? {} : { id: { in: b.ids || [] } }) }, data: { readAt: new Date() } });
  res.json({ ok: true });
});

// ================= Online store controls =================
const validTz = (z0) => { try { new Intl.DateTimeFormat('en', { timeZone: z0 }); return true; } catch { return false; } };
const storeSchema = z.object({
  onlineOrders: z.boolean().optional(), pauseNote: z.string().trim().max(200).nullable().optional(),
  pickupEnabled: z.boolean().optional(), deliveryEnabled: z.boolean().optional(),
  minOrderCents: z.number().int().min(0).max(10000000).optional(),
  deliveryCutoff: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time like 15:00').nullable().optional(),
  timezone: z.string().refine(validTz, 'Choose a valid timezone').optional(),
  deliveryRadiusMi: z.number().min(0.5).max(40).optional(),
  returnInstructions: z.string().trim().max(500).nullable().optional(),
  maxStaffDiscountPct: z.number().int().min(0).max(100).optional()
});
const STORE_FIELDS = ['onlineOrders', 'pauseNote', 'pickupEnabled', 'deliveryEnabled', 'minOrderCents', 'deliveryCutoff', 'timezone', 'deliveryRadiusMi', 'returnInstructions', 'maxStaffDiscountPct'];

const onlineStoreOnly = requireModule('onlineStore');

r.get('/store-settings', onlineStoreOnly, async (req, res) => {
  const today = localParts(req.club.timezone).date;
  const closedDays = await prisma.closedDay.findMany({ where: { clubId: req.club.id, date: { gte: today } }, orderBy: { date: 'asc' } });
  res.json({ ...Object.fromEntries(STORE_FIELDS.map((k) => [k, req.club[k]])), country: req.club.country, today, closedDays });
});

r.patch('/store-settings', onlineStoreOnly, ownerOnly, async (req, res) => {
  const b = parse(storeSchema, req.body);
  const before = Object.fromEntries(STORE_FIELDS.map((k) => [k, req.club[k]]));
  const club = await prisma.club.update({ where: { id: req.club.id }, data: b });
  const changed = Object.keys(b).filter((k) => JSON.stringify(b[k]) !== JSON.stringify(before[k]));
  await audit(req, { clubId: club.id, action: 'club.store_settings', target: changed.join(', '), data: Object.fromEntries(changed.map((k) => [k, { from: before[k], to: b[k] }])) });
  res.json(Object.fromEntries(STORE_FIELDS.map((k) => [k, club[k]])));
});

r.post('/closed-days', onlineStoreOnly, ownerOnly, async (req, res) => {
  const b = parse(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date'), note: z.string().trim().max(80).optional() }), req.body);
  if (b.date < localParts(req.club.timezone).date) throw badRequest('Choose today or a later date.');
  const row = await prisma.closedDay.upsert({ where: { clubId_date: { clubId: req.club.id, date: b.date } }, update: { note: b.note || null }, create: { clubId: req.club.id, date: b.date, note: b.note || null } });
  await audit(req, { clubId: req.club.id, action: 'club.closed_day_added', target: b.date });
  res.status(201).json(row);
});
r.delete('/closed-days/:id', onlineStoreOnly, ownerOnly, async (req, res) => {
  const d = await prisma.closedDay.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!d) throw notFound('Closed day not found');
  await prisma.closedDay.delete({ where: { id: d.id } });
  res.json({ ok: true });
});

// ================= Reports =================
r.get('/reports', async (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const since = new Date(Date.now() - days * 86400000);
  const owner = isOwner(req);
  const orders = await prisma.order.findMany({
    where: { clubId: req.club.id, createdAt: { gte: since }, status: { not: 'CANCELLED' } }, orderBy: { createdAt: 'asc' },
    include: { lines: { include: { variant: { select: { costCents: true, isService: true, sku: true, product: { select: { name: true, brand: true, sport: true, category: true } } } } } } }
  });
  const tz = req.club.timezone;
  const dayKey = (d) => localParts(tz, d).date;
  const byDay = new Map();
  for (let i = days - 1; i >= 0; i--) byDay.set(dayKey(new Date(Date.now() - i * 86400000)), { date: dayKey(new Date(Date.now() - i * 86400000)), cents: 0, orders: 0 });
  const tally = (m, k, c, extra = {}) => { const e = m.get(k) || { key: k, cents: 0, orders: 0, units: 0, ...extra }; e.cents += c.cents; e.orders += c.orders || 0; e.units += c.units || 0; m.set(k, e); };
  const byChannel = new Map(), byPay = new Map(), byCategory = new Map(), byProduct = new Map();
  let gross = 0, refunds = 0, tax = 0, discounts = 0, margin = 0, count = 0;
  for (const o of orders) {
    const net = o.totalCents - o.refundedCents;
    gross += o.totalCents; refunds += o.refundedCents; tax += o.taxCents; discounts += o.discountCents; count++;
    const d = byDay.get(dayKey(o.createdAt)); if (d) { d.cents += net; d.orders++; }
    tally(byChannel, o.channel === 'POS' ? 'In store' : 'Online', { cents: net, orders: 1 });
    tally(byPay, o.paymentMethod === 'SPLIT' ? 'Split' : o.paymentMethod === 'PAY_AT_PICKUP' ? 'Pay at pickup' : o.paymentMethod.charAt(0) + o.paymentMethod.slice(1).toLowerCase(), { cents: net, orders: 1 });
    for (const l of o.lines) {
      const p = l.variant?.product; if (!p) continue;
      const rev = l.qty * l.unitCents;
      tally(byCategory, l.variant.isService ? 'Services' : p.category, { cents: rev, units: l.qty });
      if (!l.variant.isService) tally(byProduct, `${p.brand ? p.brand + ' ' : ''}${p.name}`, { cents: rev, units: l.qty }, { sport: p.sport });
      if (owner && l.variant.costCents != null && !l.variant.isService) margin += l.qty * (l.unitCents - l.variant.costCents);
    }
  }
  const top = (m, n = 10) => [...m.values()].sort((a, b) => b.cents - a.cents).slice(0, n);
  if (req.query.format === 'csv') {
    const rows = orders.map((o) => ({ ...o, no: orderNo(o.seq) }));
    return sendCsv(res, `sales-${days}d.csv`, toCsv(rows, [['Order', 'no'], ['Date', 'createdAt'], ['Channel', 'channel'], ['Customer', 'customerName'], ['Payment', 'paymentMethod'], ['Subtotal', (o) => (o.subtotalCents / 100).toFixed(2)], ['Discount', (o) => (o.discountCents / 100).toFixed(2)], ['Tax', (o) => (o.taxCents / 100).toFixed(2)], ['Delivery', (o) => (o.shipCents / 100).toFixed(2)], ['Total', (o) => (o.totalCents / 100).toFixed(2)], ['Refunded', (o) => (o.refundedCents / 100).toFixed(2)], ['Status', 'status']]));
  }
  res.json({
    days, currency: req.club.currency, orders: count, grossCents: gross, refundsCents: refunds, netCents: gross - refunds, taxCents: tax, discountsCents: discounts,
    avgOrderCents: count ? Math.round((gross - refunds) / count) : 0, marginCents: owner ? margin : null,
    byDay: [...byDay.values()], byChannel: top(byChannel), byPayment: top(byPay), byCategory: top(byCategory), topProducts: top(byProduct)
  });
});

// ================= What Armerd owes the club (owner) =================
// Online orders with the commission made on each. Filter by status group, delivery/pickup and dates.
r.get('/payouts/orders', ownerOnly, async (req, res) => {
  const q = req.query;
  res.json(await clubOrderRows(req.club.id, { group: String(q.group || ''), fulfilment: String(q.fulfilment || ''), from: q.from && new Date(String(q.from)), to: q.to && new Date(String(q.to)) }));
});

r.get('/payouts', ownerOnly, async (req, res) => {
  const S = await getSettings();
  const start = weekStart(), prev = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 7);
  const [thisWeek, lastWeek, payouts, disputes] = await Promise.all([
    computePeriod(req.club.id, start, new Date(Date.now() + 1000)),
    computePeriod(req.club.id, prev, start),
    prisma.payout.findMany({ where: { clubId: req.club.id }, orderBy: { periodEnd: 'desc' }, take: 24 }),
    prisma.dispute.findMany({ where: { clubId: req.club.id }, orderBy: { createdAt: 'desc' }, take: 20 })
  ]);
  res.json({ currency: req.club.currency, commission: await commissionFor(req.club), payoutsHeld: req.club.payoutsHeld, connected: !!req.club.stripeAccountId, thisWeek, lastWeek, weekStart: start, payouts, disputes });
});

// ================= The till: refunds and cash-up =================
const refundSchema = z.object({ lines: z.array(z.object({ orderLineId: z.string(), qty: z.number().int().min(1) })).min(1, 'Choose what to refund'), reason: z.string().trim().min(2, 'Give a reason').max(120), restock: z.boolean().default(true) });
r.post('/orders/:id/refund', requireModule('orders'), staff, async (req, res) => {
  const b = parse(refundSchema, req.body);
  const o = await prisma.order.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!o) throw notFound('Order not found');
  const out = await refundCounterSale(o.id, { ...b, actorKind: req.actorKind, actorName: actorName(req), userId: req.user.id });
  await audit(req, { clubId: req.club.id, action: 'order.refunded', target: o.id, data: { refundCents: out.refundCents } });
  res.json(out);
});

async function tillFor(club, day) {
  const { start, end } = dayRangeUtc(club.timezone, day);
  const sales = await prisma.order.findMany({ where: { clubId: club.id, channel: 'POS', status: { not: 'CANCELLED' }, createdAt: { gte: start, lt: end } }, select: { paymentMethod: true, totalCents: true, payments: true } });
  let cash = 0, card = 0, account = 0;
  for (const o of sales) {
    const parts = Array.isArray(o.payments) && o.payments.length ? o.payments : [{ method: o.paymentMethod, cents: o.totalCents }];
    for (const p of parts) { if (p.method === 'CASH') cash += p.cents; else if (p.method === 'CARD') card += p.cents; else if (p.method === 'ACCOUNT') account += p.cents; }
  }
  // refunds handed back today (the refund happened today even if the sale was earlier)
  const refunded = await prisma.order.findMany({ where: { clubId: club.id, channel: 'POS', NOT: { refundLog: { equals: null } } }, select: { refundLog: true } });
  let cashOut = 0, cardOut = 0;
  for (const o of refunded) for (const e of o.refundLog || []) { const at = new Date(e.at); if (at >= start && at < end) { cashOut += e.cashCents || 0; cardOut += e.cardCents || 0; } }
  return { cashSales: cash, cardSales: card, accountSales: account, cashRefunds: cashOut, cardRefunds: cardOut, expectedCashCents: cash - cashOut, cardCents: card - cardOut, orders: sales.length };
}

r.get('/cash-up', staff, async (req, res) => {
  const day = localParts(req.club.timezone).date;
  const [till, closed, history] = await Promise.all([tillFor(req.club, day), prisma.cashUp.findUnique({ where: { clubId_day: { clubId: req.club.id, day } } }), prisma.cashUp.findMany({ where: { clubId: req.club.id }, orderBy: { day: 'desc' }, take: 14 })]);
  res.json({ day, currency: req.club.currency, ...till, closed, history });
});

r.post('/cash-up', staff, async (req, res) => {
  const b = parse(z.object({ countedCashCents: z.number().int().min(0), floatCents: z.number().int().min(0).default(0), note: z.string().trim().max(200).optional() }), req.body);
  const day = localParts(req.club.timezone).date;
  if (await prisma.cashUp.findUnique({ where: { clubId_day: { clubId: req.club.id, day } } })) throw badRequest('Today’s till is already closed.');
  const till = await tillFor(req.club, day);
  const expected = b.floatCents + till.expectedCashCents;
  const row = await prisma.cashUp.create({ data: { clubId: req.club.id, day, floatCents: b.floatCents, expectedCashCents: expected, countedCashCents: b.countedCashCents, varianceCents: b.countedCashCents - expected, cardCents: till.cardCents, note: b.note || null, closedById: req.user.id } });
  await audit(req, { clubId: req.club.id, action: 'till.closed', target: day, data: { varianceCents: row.varianceCents } });
  res.status(201).json(row);
});

// ================= Promotions =================
const promoSchema = z.object({
  label: z.string().trim().min(2, 'Name the promotion').max(60),
  kind: z.enum(['PERCENT', 'AMOUNT']), value: z.number().int().min(1),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{3,20}$/, 'Use 3–20 letters, numbers or dashes').nullable().optional(),
  scope: z.enum(['ALL', 'SPORT', 'CATEGORY', 'BRAND']).default('ALL'), scopeValue: z.string().trim().max(60).nullable().optional(),
  minSubtotalCents: z.number().int().min(0).default(0),
  startsAt: z.string().datetime().nullable().optional(), endsAt: z.string().datetime().nullable().optional(),
  usageLimit: z.number().int().min(1).nullable().optional(), active: z.boolean().default(true)
}).superRefine((p, ctx) => {
  if (p.kind === 'PERCENT' && p.value > 90) ctx.addIssue({ code: 'custom', message: 'A percentage can be at most 90%', path: ['value'] });
  if (p.scope !== 'ALL' && !p.scopeValue) ctx.addIssue({ code: 'custom', message: 'Say which sport, category or brand it covers', path: ['scopeValue'] });
  if (p.startsAt && p.endsAt && p.endsAt < p.startsAt) ctx.addIssue({ code: 'custom', message: 'The end must be after the start', path: ['endsAt'] });
});
const promoData = (b) => ({ ...b, code: b.code || null, scopeValue: b.scope === 'ALL' ? null : b.scopeValue, startsAt: b.startsAt ? new Date(b.startsAt) : null, endsAt: b.endsAt ? new Date(b.endsAt) : null, usageLimit: b.usageLimit ?? null });

r.get('/promotions', async (req, res) => res.json(await prisma.promotion.findMany({ where: { clubId: req.club.id }, orderBy: [{ active: 'desc' }, { createdAt: 'desc' }] })));
r.post('/promotions', ownerOnly, async (req, res) => {
  const b = parse(promoSchema, req.body);
  if (b.code && (await prisma.promotion.findUnique({ where: { clubId_code: { clubId: req.club.id, code: b.code } } }))) throw badRequest('You already have a promotion with that code.');
  const p = await prisma.promotion.create({ data: { ...promoData(b), clubId: req.club.id } });
  await audit(req, { clubId: req.club.id, action: 'promotion.created', target: p.label });
  res.status(201).json(p);
});
r.patch('/promotions/:id', ownerOnly, async (req, res) => {
  const existing = await prisma.promotion.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!existing) throw notFound('Promotion not found');
  const b = parse(z.object({ active: z.boolean() }).or(promoSchema), req.body);
  if (b.code && b.code !== existing.code && (await prisma.promotion.findUnique({ where: { clubId_code: { clubId: req.club.id, code: b.code } } }))) throw badRequest('You already have a promotion with that code.');
  const p = await prisma.promotion.update({ where: { id: existing.id }, data: 'label' in b ? promoData(b) : { active: b.active } });
  await audit(req, { clubId: req.club.id, action: 'promotion.updated', target: p.label });
  res.json(p);
});
r.delete('/promotions/:id', ownerOnly, async (req, res) => {
  const existing = await prisma.promotion.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!existing) throw notFound('Promotion not found');
  if (existing.used > 0) { await prisma.promotion.update({ where: { id: existing.id }, data: { active: false } }); return res.json({ ok: true, deactivated: true }); }
  await prisma.promotion.delete({ where: { id: existing.id } });
  res.json({ ok: true });
});

// ================= Product photos =================
import { putFile, removeFile } from '../lib/storage.js';
const sniff = (buf) => (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff ? 'jpg' : buf.length > 12 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ? 'png' : buf.length > 12 && buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP' ? 'webp' : null);

r.post('/products/:id/images', staff, async (req, res) => {
  const { dataUrl } = parse(z.object({ dataUrl: z.string().max(6_000_000) }), req.body);
  const p = await prisma.product.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!p) throw notFound('Product not found');
  if ((await prisma.productImage.count({ where: { productId: p.id } })) >= 8) throw badRequest('A product can have up to 8 photos.');
  const m = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) throw badRequest('Upload a JPEG, PNG or WebP photo.');
  const buf = Buffer.from(m[1], 'base64');
  if (buf.length > 3 * 1024 * 1024) throw badRequest('That photo is over 3 MB. Try a smaller one.');
  const ext = sniff(buf);
  if (!ext) throw badRequest('That file isn’t a valid JPEG, PNG or WebP image.');
  const url = await putFile(`${req.club.id}/${crypto.randomBytes(12).toString('hex')}.${ext}`, buf, ext);
  const position = await prisma.productImage.count({ where: { productId: p.id } });
  const img = await prisma.productImage.create({ data: { clubId: req.club.id, productId: p.id, url, position } });
  await audit(req, { clubId: req.club.id, action: 'product.photo_added', target: p.name });
  res.status(201).json(img);
});

r.delete('/products/:id/images/:imageId', staff, async (req, res) => {
  const img = await prisma.productImage.findFirst({ where: { id: req.params.imageId, productId: req.params.id, clubId: req.club.id } });
  if (!img) throw notFound('Photo not found');
  await prisma.productImage.delete({ where: { id: img.id } });
  await removeFile(img.url);
  const rest = await prisma.productImage.findMany({ where: { productId: req.params.id }, orderBy: { position: 'asc' } });
  for (const [i, x] of rest.entries()) if (x.position !== i) await prisma.productImage.update({ where: { id: x.id }, data: { position: i } });
  res.json({ ok: true });
});

// The first photo is the one shown in the shop: move one to the front.
r.post('/products/:id/images/:imageId/primary', staff, async (req, res) => {
  const all = await prisma.productImage.findMany({ where: { productId: req.params.id, clubId: req.club.id }, orderBy: { position: 'asc' } });
  const pick = all.find((i) => i.id === req.params.imageId);
  if (!pick) throw notFound('Photo not found');
  const order = [pick, ...all.filter((i) => i.id !== pick.id)];
  for (const [i, x] of order.entries()) await prisma.productImage.update({ where: { id: x.id }, data: { position: i } });
  res.json({ ok: true });
});

// ================= Members: notes, tags, messages =================
r.patch('/members/:id/notes', requireModule('members'), staff, async (req, res) => {
  const b = parse(z.object({ notes: z.string().trim().max(1000).nullable().optional(), tags: z.array(z.string().trim().min(1).max(24)).max(10).optional() }), req.body);
  const m = await prisma.membership.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!m) throw notFound('Member not found');
  const tags = b.tags ? [...new Set(b.tags.map((t) => t.toLowerCase()))] : undefined;
  res.json(await prisma.membership.update({ where: { id: m.id }, data: { ...('notes' in b && { notes: b.notes || null }), ...(tags && { tags }) } }));
});

r.post('/members/message', requireModule('members'), ownerOnly, async (req, res) => {
  const b = parse(z.object({ subject: z.string().trim().min(3, 'Add a subject').max(80), body: z.string().trim().min(3).max(500), tag: z.string().trim().optional() }), req.body);
  const to = await prisma.membership.findMany({ where: { clubId: req.club.id, userId: { not: null }, ...(b.tag && { tags: { has: b.tag.toLowerCase() } }) }, select: { userId: true } });
  const ids = [...new Set(to.map((m) => m.userId))];
  for (const id of ids) await notifyUser(id, { kind: 'club', title: `${req.club.name}: ${b.subject}`, body: b.body, link: '/store/' + req.club.slug });
  await audit(req, { clubId: req.club.id, action: 'members.messaged', target: b.tag || 'all', data: { count: ids.length, subject: b.subject } });
  res.json({ sent: ids.length });
});

// ================= Stringing history =================
r.get('/string-history', async (req, res) => {
  const { customerId, q } = req.query;
  if (!customerId && !(q && String(q).trim().length >= 2)) return res.json([]);
  const jobs = await prisma.stringJob.findMany({
    where: { clubId: req.club.id, ...(customerId ? { customerId: String(customerId) } : { customerName: { contains: String(q).trim(), mode: 'insensitive' } }) },
    orderBy: { createdAt: 'desc' }, take: 30
  });
  const seen = new Set(), out = [];
  for (const j of jobs) {
    const k = [j.customerName, j.racquet, j.stringName, j.tension].join('|').toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ customerName: j.customerName, racquet: j.racquet, stringName: j.stringName, tension: j.tension, stringVariantId: j.stringVariantId, lastAt: j.createdAt });
    if (out.length >= 6) break;
  }
  res.json(out);
});

export default r;
