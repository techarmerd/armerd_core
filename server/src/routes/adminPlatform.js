import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest } from '../lib/http.js';
import { needs } from '../lib/perms.js';
import { audit } from '../lib/audit.js';
import { SETTING_DEFS, getSettings, clearSettingsCache } from '../lib/settings.js';
import { fxRates, toInr } from '../lib/fx.js';
import { computePeriod, weekStart, parseWeek, weekLabel, makePayout } from '../lib/finance.js';
import { getSlabs, checkSlabs, DEFAULT_SLABS, SLAB_KEY } from '../lib/commission.js';
import { getClubModules, setClubModules, MODULE_LABELS } from '../lib/features.js';
import { cityKey, getDisabledMarkets, setCityEnabled, clearMarketsCache } from '../lib/markets.js';
import { toCsv, sendCsv } from '../lib/csv.js';

const r = Router();
const reason = (req) => {
  if (!req.adminReason || String(req.adminReason).trim().length < 3) throw badRequest('Give a reason; it is kept in the audit log');
};

// ================= Markets =================
r.get('/markets', async (_req, res) => {
  const [markets, clubs, disabled] = await Promise.all([
    prisma.market.findMany({ orderBy: { name: 'asc' } }),
    prisma.club.findMany({ select: { country: true, city: true, status: true, currency: true } }),
    getDisabledMarkets()
  ]);
  res.json(markets.map((m) => {
    const here = clubs.filter((c) => c.country === m.code);
    const cityMap = new Map();
    for (const c of here) {
      const name = (c.city || '').trim() || 'Unknown';
      const k = name.toLowerCase();
      const entry = cityMap.get(k) || {
        city: name,
        clubs: 0,
        liveClubs: 0,
        enabled: c.city ? !disabled.cities.has(cityKey(m.code, name)) : true
      };
      entry.clubs += 1;
      if (c.status === 'LIVE') entry.liveClubs += 1;
      cityMap.set(k, entry);
    }
    const cities = [...cityMap.values()].sort((a, b) => a.city.localeCompare(b.city));
    return { ...m, clubs: here.length, liveClubs: here.filter((c) => c.status === 'LIVE').length, cities, mismatched: here.filter((c) => c.currency !== m.currency).length };
  }));
});

const marketSchema = z.object({
  name: z.string().trim().min(2), currency: z.string().trim().length(3).transform((s) => s.toUpperCase()), fxToUsd: z.number().positive().max(10000),
  taxBps: z.number().int().min(0).max(5000), riderBaseCents: z.number().int().min(0).max(100000).optional(), riderPerMileCents: z.number().int().min(0).max(100000).optional(), deliveryRadiusMi: z.number().min(0.5).max(40), enabled: z.boolean()
});

r.post('/markets', needs('markets'), async (req, res) => {
  reason(req);
  const b = parse(marketSchema.extend({ code: z.string().trim().length(2).transform((s) => s.toUpperCase()) }), req.body);
  if (await prisma.market.findUnique({ where: { code: b.code } })) throw badRequest('That country is already a market.');
  const m = await prisma.market.create({ data: b });
  clearMarketsCache();
  await audit(req, { action: 'admin.market_added', target: `${b.name} (${b.code})` });
  res.status(201).json(m);
});

// Changing currency or tax here sets the defaults for NEW clubs. It never silently reprices an existing club.
r.put('/markets/:code', needs('markets'), async (req, res) => {
  reason(req);
  const b = parse(marketSchema.partial(), req.body);
  const m = await prisma.market.findUnique({ where: { code: req.params.code.toUpperCase() } });
  if (!m) throw notFound('Market not found');
  const updated = await prisma.market.update({ where: { code: m.code }, data: b });
  clearMarketsCache();
  await audit(req, { action: 'admin.market_edited', target: m.code, data: Object.fromEntries(Object.keys(b).filter((k) => b[k] !== m[k]).map((k) => [k, { from: m[k], to: b[k] }])) });
  res.json(updated);
});

r.put('/markets/:code/cities', needs('markets'), async (req, res) => {
  reason(req);
  const m = await prisma.market.findUnique({ where: { code: req.params.code.toUpperCase() } });
  if (!m) throw notFound('Market not found');
  const b = parse(z.object({ city: z.string().trim().min(1), enabled: z.boolean() }), req.body);
  await setCityEnabled(m.code, b.city, b.enabled);
  await audit(req, { action: b.enabled ? 'admin.city_enabled' : 'admin.city_disabled', target: `${b.city} (${m.code})`, data: { city: b.city, country: m.code, enabled: b.enabled, reason: req.adminReason } });
  res.json({ ok: true, city: b.city, country: m.code, enabled: b.enabled });
});

// ================= Settings =================
r.get('/settings', async (_req, res) => {
  const values = await getSettings();
  res.json(Object.entries(SETTING_DEFS).map(([key, d]) => ({ key, label: d.label, unit: d.unit, min: d.min, max: d.max, value: values[key], default: d.def() })));
});

r.put('/settings', needs('settings'), async (req, res) => {
  reason(req);
  const body = parse(z.object({ values: z.record(z.number()) }), req.body).values;
  const before = await getSettings();
  for (const [key, value] of Object.entries(body)) {
    const d = SETTING_DEFS[key];
    if (!d) throw badRequest('Unknown setting: ' + key);
    if (!Number.isFinite(value) || value < d.min || value > d.max) throw badRequest(`${d.label} must be between ${d.min} and ${d.max} ${d.unit}`);
    await prisma.platformSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  clearSettingsCache();
  await audit(req, { action: 'admin.settings_changed', target: Object.keys(body).join(', '), data: Object.fromEntries(Object.entries(body).filter(([k, v]) => before[k] !== v).map(([k, v]) => [k, { from: before[k], to: v }])) });
  res.json({ ok: true });
});

// ================= Club portal modules (lock / unlock) =================
r.get('/modules', async (_req, res) => {
  res.json({ modules: await getClubModules(), labels: MODULE_LABELS });
});

r.put('/modules', needs('settings'), async (req, res) => {
  const why = reason(req);
  const b = parse(z.object({
    orders: z.boolean().optional(),
    members: z.boolean().optional(),
    onlineStore: z.boolean().optional(),
    locations: z.boolean().optional()
  }), req.body);
  const before = await getClubModules();
  const after = await setClubModules(b);
  await audit(req, { action: 'admin.modules_changed', target: 'Club modules', data: { before, after, reason: why } });
  res.json({ ok: true, modules: after });
});

// ================= Commission slabs =================
r.get('/commission', async (_req, res) => res.json({ slabs: await getSlabs(), defaults: DEFAULT_SLABS }));

r.put('/commission', needs('finance'), async (req, res) => {
  const why = reason(req);
  const slabItem = z.object({ fromInr: z.number().optional(), fromUsd: z.number().optional(), bps: z.number() });
  const body = parse(z.object({ slabs: z.object({ PICKUP: z.array(slabItem), SHIP: z.array(slabItem) }) }), req.body);
  let clean;
  try { clean = checkSlabs(body.slabs); } catch (e) { throw badRequest(e.message); }
  const before = await getSlabs();
  await prisma.platformSetting.upsert({ where: { key: SLAB_KEY }, update: { value: clean }, create: { key: SLAB_KEY, value: clean } });
  await audit(req, { action: 'admin.commission_changed', target: 'Commission slabs', data: { before, after: clean, reason: why } });
  res.json({ ok: true });
});

// ================= Finance =================
// Payouts are weekly, Monday to Sunday. A period is an ISO week such as 2026-W47; the default is the last full week.
const parsePeriod = (p) => {
  const start = parseWeek(p) || (() => { const d = weekStart(); d.setDate(d.getDate() - 7); return d; })();
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
  return { start, end, label: weekLabel(start) };
};

r.get('/finance/summary', async (req, res) => {
  const { start, end, label } = parsePeriod(req.query.period);
  const fx = await fxRates();
  const S = await getSettings();
  const clubs = await prisma.club.findMany({ where: { status: { in: ['LIVE', 'PAUSED'] } }, orderBy: { name: 'asc' } });
  const payouts = await prisma.payout.findMany({ where: { periodStart: start, periodEnd: end } });
  const byClub = Object.fromEntries(payouts.map((p) => [p.clubId, p]));
  const rows = [];
  for (const c of clubs) {
    const p = await computePeriod(c.id, start, end);
    if (!p.orders) continue;
    const po = byClub[c.id] || null;
    rows.push({ clubId: c.id, club: c.name, city: c.city, country: c.country, currency: c.currency, payoutsHeld: c.payoutsHeld, feeBps: c.feeBps ?? (p.grossCents ? Math.round((p.feeCents * 10000) / p.grossCents) : 0), feeOverride: !!c.commissionSlabs, ...p, payout: po ? { id: po.id, status: po.status, paidAt: po.paidAt } : null, netInrCents: toInr(p.netCents, c.currency, fx), feeInrCents: toInr(p.feeCents, c.currency, fx), grossInrCents: toInr(p.grossCents, c.currency, fx) });
  }
  if (req.query.format === 'csv') {
    return sendCsv(res, `armerd-finance-${label}.csv`, toCsv(rows, [['Club', 'club'], ['Country', 'country'], ['Currency', 'currency'], ['Orders', 'orders'], ['Gross', (x) => (x.grossCents / 100).toFixed(2)], ['Refunds', (x) => (x.refundCents / 100).toFixed(2)], ['Armerd fee', (x) => (x.feeCents / 100).toFixed(2)], ['Net to club', (x) => (x.netCents / 100).toFixed(2)], ['Fee %', (x) => (x.feeBps / 100).toFixed(2)], ['Payout', (x) => x.payout?.status || 'not generated'], ['Net INR', (x) => (x.netInrCents / 100).toFixed(2)]]));
  }
  const sum = (f) => rows.reduce((s, x) => s + x[f], 0);
  res.json({ period: label, rows, totals: { orders: sum('orders'), grossInrCents: sum('grossInrCents'), feeInrCents: sum('feeInrCents'), netInrCents: sum('netInrCents'), pending: rows.filter((x) => !x.payout).length } });
});

r.get('/finance/payouts', async (req, res) => {
  const where = {};
  if (req.query.status) where.status = String(req.query.status);
  if (req.query.clubId) where.clubId = String(req.query.clubId);
  const rows = await prisma.payout.findMany({ where, orderBy: { periodEnd: 'desc' }, take: 300, include: { club: { select: { name: true, country: true, payoutsHeld: true } } } });
  if (req.query.format === 'csv') {
    return sendCsv(res, 'armerd-payouts.csv', toCsv(rows, [['Club', (p) => p.club.name], ['Period start', 'periodStart'], ['Period end', 'periodEnd'], ['Currency', 'currency'], ['Gross', (p) => (p.grossCents / 100).toFixed(2)], ['Refunds', (p) => (p.refundCents / 100).toFixed(2)], ['Fee', (p) => (p.feeCents / 100).toFixed(2)], ['Net', (p) => (p.netCents / 100).toFixed(2)], ['Status', 'status'], ['Paid at', 'paidAt']]));
  }
  res.json(rows);
});

r.post('/finance/payouts/generate', needs('finance'), async (req, res) => {
  reason(req);
  const { period, clubId } = parse(z.object({ period: z.string().regex(/^\d{4}-W\d{2}$/), clubId: z.string().optional() }), req.body);
  const { start, end } = parsePeriod(period);
  if (end > new Date()) throw badRequest('That period is not over yet.');
  const clubs = clubId ? [{ id: clubId }] : await prisma.club.findMany({ where: { status: { in: ['LIVE', 'PAUSED'] } }, select: { id: true } });
  let created = 0;
  for (const c of clubs) if (await makePayout(c.id, start, end)) created++;
  await audit(req, { action: 'admin.payouts_generated', target: period, data: { created } });
  res.json({ created });
});

r.post('/finance/payouts/:id/pay', needs('finance'), async (req, res) => {
  reason(req);
  const p = await prisma.payout.findUnique({ where: { id: req.params.id }, include: { club: true } });
  if (!p) throw notFound('Payout not found');
  if (p.status === 'PAID') throw badRequest('This payout is already paid.');
  if (p.club.payoutsHeld) throw badRequest(`Payouts are on hold for ${p.club.name}. Release them first.`);
  await prisma.payout.update({ where: { id: p.id }, data: { status: 'PAID', paidAt: new Date() } });
  await audit(req, { clubId: p.clubId, action: 'admin.payout_paid', target: p.id });
  res.json({ ok: true });
});

r.post('/finance/payouts/:id/hold', needs('finance'), async (req, res) => {
  reason(req);
  const p = await prisma.payout.findUnique({ where: { id: req.params.id } });
  if (!p) throw notFound('Payout not found');
  if (p.status === 'PAID') throw badRequest('This payout is already paid.');
  await prisma.payout.update({ where: { id: p.id }, data: { status: p.status === 'HELD' ? 'PENDING' : 'HELD' } });
  await audit(req, { clubId: p.clubId, action: p.status === 'HELD' ? 'admin.payout_released' : 'admin.payout_held', target: p.id });
  res.json({ ok: true });
});

r.get('/finance/disputes', async (req, res) => {
  const rows = await prisma.dispute.findMany({ where: req.query.status ? { status: String(req.query.status) } : {}, orderBy: { createdAt: 'desc' }, take: 200, include: { club: { select: { name: true, currency: true } } } });
  res.json(rows);
});

r.post('/finance/disputes', needs('finance'), async (req, res) => {
  const b = parse(z.object({ clubId: z.string(), orderId: z.string().optional(), amountCents: z.number().int().min(1), reason: z.string().trim().min(3) }), req.body);
  if (!(await prisma.club.findUnique({ where: { id: b.clubId } }))) throw notFound('Club not found');
  const d = await prisma.dispute.create({ data: b });
  await audit(req, { clubId: b.clubId, action: 'admin.dispute_opened', target: d.id });
  res.status(201).json(d);
});

r.post('/finance/disputes/:id/resolve', needs('finance'), async (req, res) => {
  const b = parse(z.object({ status: z.enum(['WON', 'LOST']), note: z.string().trim().optional() }), req.body);
  const d = await prisma.dispute.findUnique({ where: { id: req.params.id } });
  if (!d) throw notFound('Dispute not found');
  if (d.status !== 'OPEN') throw badRequest('This dispute is already resolved.');
  await prisma.dispute.update({ where: { id: d.id }, data: { status: b.status, note: b.note || null, resolvedAt: new Date() } });
  await audit(req, { clubId: d.clubId, action: 'admin.dispute_' + b.status.toLowerCase(), target: d.id });
  res.json({ ok: true });
});

// ================= Analytics =================
r.get('/analytics', async (req, res) => {
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  const since = new Date(Date.now() - days * 86400000);
  const fx = await fxRates();
  const orders = await prisma.order.findMany({
    where: { createdAt: { gte: since }, status: { not: 'CANCELLED' } },
    select: { id: true, clubId: true, channel: true, fulfilment: true, totalCents: true, feeCents: true, createdAt: true, customerId: true, club: { select: { name: true, city: true, country: true, currency: true } }, lines: { select: { name: true, qty: true, unitCents: true, variant: { select: { isService: true, product: { select: { sport: true, category: true, brand: true, name: true } } } } } } }
  });
  const inr = (o) => toInr(o.totalCents, o.club.currency, fx);
  const gmv = orders.reduce((s, o) => s + inr(o), 0);
  const group = (keyFn, valFn = inr) => {
    const m = new Map();
    for (const o of orders) { const k = keyFn(o); if (k == null) continue; const e = m.get(k) || { key: k, orders: 0, gmvInrCents: 0 }; e.orders++; e.gmvInrCents += valFn(o); m.set(k, e); }
    return [...m.values()].sort((a, b) => b.gmvInrCents - a.gmvInrCents);
  };
  const byDay = Array.from({ length: days }, (_, i) => ({ date: new Date(since.getTime() + (i + 1) * 86400000).toISOString().slice(0, 10), orders: 0, gmvInrCents: 0 }));
  for (const o of orders) { const d = byDay.find((x) => x.date === o.createdAt.toISOString().slice(0, 10)); if (d) { d.orders++; d.gmvInrCents += inr(o); } }
  const sports = new Map(), products = new Map();
  for (const o of orders) {
    for (const l of o.lines) {
      const p = l.variant?.product;
      if (!p || l.variant.isService) continue;
      const v = toInr(l.qty * l.unitCents, o.club.currency, fx);
      const s = sports.get(p.sport) || { key: p.sport, units: 0, gmvInrCents: 0 }; s.units += l.qty; s.gmvInrCents += v; sports.set(p.sport, s);
      const k = `${p.brand || ''} ${p.name}`.trim();
      const pr = products.get(k) || { key: k, sport: p.sport, units: 0, gmvInrCents: 0 }; pr.units += l.qty; pr.gmvInrCents += v; products.set(k, pr);
    }
  }
  const top = (m, n = 8) => [...m.values()].sort((a, b) => b.gmvInrCents - a.gmvInrCents).slice(0, n);
  const [searches, newPlayers, clubsLive] = await Promise.all([
    prisma.searchLog.groupBy({ by: ['q'], where: { createdAt: { gte: since } }, _count: { _all: true }, _avg: { results: true }, orderBy: { _count: { q: 'desc' } }, take: 40 }),
    prisma.user.count({ where: { createdAt: { gte: since }, isAdmin: false, staff: { none: {} } } }),
    prisma.club.count({ where: { status: 'LIVE' } })
  ]);
  res.json({
    days, orders: orders.length, gmvInrCents: gmv, feesInrCents: orders.reduce((s, o) => s + toInr(o.feeCents, o.club.currency, fx), 0),
    aovInrCents: orders.length ? Math.round(gmv / orders.length) : 0, newPlayers, clubsLive, byDay,
    byCountry: group((o) => o.club.country), byClub: group((o) => o.club.name).slice(0, 8), byCity: group((o) => o.club.city).slice(0, 8),
    byChannel: group((o) => (o.channel === 'POS' ? 'In store (POS)' : 'Online')), byFulfilment: group((o) => ({ PICKUP: 'Pickup', SHIP: 'Delivery', IN_STORE: 'In store' }[o.fulfilment])),
    bySport: top(sports, 10), topProducts: top(products, 10),
    topSearches: searches.map((s) => ({ q: s.q, searches: s._count._all, avgResults: Math.round((s._avg.results || 0) * 10) / 10 })).slice(0, 10),
    noResults: searches.filter((s) => (s._avg.results || 0) === 0).map((s) => ({ q: s.q, searches: s._count._all })).slice(0, 10)
  });
});

export default r;
