import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { Prisma } from '@prisma/client';
import { parse, notFound, badRequest } from '../lib/http.js';
import { requireAdmin, actorName, publicUser } from '../lib/auth.js';
import { needs, ADMIN_ROLES, can } from '../lib/perms.js';
import { audit } from '../lib/audit.js';
import { getSettings } from '../lib/settings.js';
import { fxRates, toInr } from '../lib/fx.js';
import { geocodePostcode } from '../lib/geo.js';
import { toCsv, sendCsv } from '../lib/csv.js';
import { advanceOrder, cancelOrder, orderInclude, presentOrder, event } from '../lib/orders.js';
import { orderNo } from '../lib/money.js';
import { onboardingChecklist } from './clubs.js';
import catalogAdmin from './adminCatalog.js';
import platformAdmin from './adminPlatform.js';
import deliveryAdmin from './adminDelivery.js';
import opsAdmin from './adminOps.js';
import { commissionFor, checkList, getSlabs } from '../lib/commission.js';
import { clubOrderRows } from '../lib/finance.js';
import { ALLOWED_SPORTS, ensureClubCategories } from '../lib/taxonomy.js';
import { TIMEZONE, DELIVERY_FEE, slugifyClub, ensureStringingService } from '../lib/clubBootstrap.js';
import { saveClubUpiQr, deleteClubUpiQr, removeFile } from '../lib/storage.js';
import { convertClubToInr } from '../lib/currency.js';

const r = Router();
r.use(requireAdmin);
r.use(catalogAdmin);
r.use(platformAdmin);
r.use(deliveryAdmin);
r.use(opsAdmin);

const needReason = (req) => {
  if (!req.adminReason || String(req.adminReason).trim().length < 3) throw badRequest('Give a reason; it is shown in the audit log and to the club');
};
const OPEN = ['NEW', 'PICKING', 'READY'];
const slaDate = async () => new Date(Date.now() - (await getSettings()).orderSlaHours * 3600 * 1000);
const tempPassword = () => crypto.randomBytes(5).toString('hex');
const slugify = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// ================= Overview =================
r.get('/overview', async (_req, res) => {
  const S = await getSettings();
  const fx = await fxRates();
  const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
  const startMonth = new Date(startToday.getFullYear(), startToday.getMonth(), 1);
  const since14 = new Date(startToday.getTime() - 13 * 86400000);
  const stuckSince = new Date(Date.now() - S.stuckOnboardingDays * 86400000);
  const sla = await slaDate();
  const [recent, clubs, players, late, review, stuck, held, returnsOpen, requests, disputes, clubRows, deliveryFailed, stale, ridersPending] = await Promise.all([
    prisma.order.findMany({ where: { createdAt: { gte: since14 }, status: { not: 'CANCELLED' } }, select: { clubId: true, totalCents: true, feeCents: true, createdAt: true } }),
    prisma.club.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.user.count({ where: { isAdmin: false, staff: { none: {} }, rider: null } }),
    prisma.order.findMany({ where: { channel: 'ONLINE', status: { in: OPEN }, createdAt: { lt: sla } }, include: { club: { select: { name: true } } }, orderBy: { createdAt: 'asc' } }),
    prisma.club.findMany({ where: { status: 'REVIEW' } }),
    prisma.club.findMany({ where: { status: 'ONBOARDING', createdAt: { lt: stuckSince } } }),
    prisma.club.findMany({ where: { payoutsHeld: true } }),
    prisma.returnRequest.count({ where: { status: { in: ['REQUESTED', 'RECEIVED'] } } }),
    prisma.catalogRequest.count({ where: { status: 'PENDING' } }),
    prisma.dispute.count({ where: { status: 'OPEN' } }),
    prisma.club.findMany({ select: { id: true, currency: true } }),
    prisma.delivery.count({ where: { status: 'FAILED' } }),
    prisma.delivery.count({ where: { status: 'READY', readyAt: { lt: new Date(Date.now() - 30 * 60000) }, OR: [{ batchId: null }, { batch: { status: 'OPEN' } }] } }),
    prisma.rider.count({ where: { status: 'PENDING' } })
  ]);
  const cur = Object.fromEntries(clubRows.map((c) => [c.id, c.currency]));
  const inr = (o, f = 'totalCents') => toInr(o[f], cur[o.clubId], fx);
  const today = recent.filter((o) => o.createdAt >= startToday);
  const month = recent.filter((o) => o.createdAt >= startMonth);
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(since14.getTime() + i * 86400000); return { date: d.toISOString().slice(0, 10), gmvInrCents: 0, orders: 0 }; });
  for (const o of recent) { const d = days.find((x) => x.date === new Date(o.createdAt.getTime() - o.createdAt.getTimezoneOffset() * 60000).toISOString().slice(0, 10)) || days.find((x) => x.date === o.createdAt.toISOString().slice(0, 10)); if (d) { d.gmvInrCents += inr(o); d.orders++; } }
  const alerts = [];
  if (deliveryFailed) alerts.push({ level: 'high', title: `${deliveryFailed} failed deliver${deliveryFailed === 1 ? 'y' : 'ies'} need a decision`, detail: 'Retry, cancel or mark delivered', link: '/admin/delivery?tab=deliveries' });
  if (stale) alerts.push({ level: 'high', title: `${stale} packed order${stale === 1 ? '' : 's'} waiting over 30 min for a rider`, detail: 'Assign a rider or re-plan dispatch', link: '/admin/delivery?tab=trips' });
  if (ridersPending) alerts.push({ level: 'normal', title: `${ridersPending} delivery partner application${ridersPending === 1 ? '' : 's'}`, detail: 'Approve to let them take trips', link: '/admin/delivery?tab=riders' });
  if (late.length) alerts.push({ level: 'high', title: `${late.length} online orders past the ${S.orderSlaHours} h SLA`, detail: [...new Set(late.map((o) => o.club.name))].slice(0, 3).join(', '), link: '/admin/orders?late=1' });
  for (const c of review) alerts.push({ level: 'normal', title: `${c.name} is waiting for go-live review`, detail: 'Submitted by the club', link: '/admin/clubs/' + c.id });
  for (const c of stuck) alerts.push({ level: 'normal', title: `${c.name} has been onboarding for over ${S.stuckOnboardingDays} days`, detail: 'Offer a setup call', link: '/admin/clubs/' + c.id });
  for (const c of held) alerts.push({ level: 'high', title: `Payouts held for ${c.name}`, detail: 'Release once resolved', link: '/admin/clubs/' + c.id });
  if (disputes) alerts.push({ level: 'high', title: `${disputes} open payment disputes`, detail: 'Respond before the deadline', link: '/admin/finance' });
  if (requests) alerts.push({ level: 'normal', title: `${requests} catalogue requests from clubs`, detail: 'Approve to add to the master catalogue', link: '/admin/catalogue?tab=requests' });
  if (returnsOpen) alerts.push({ level: 'low', title: `${returnsOpen} returns waiting on clubs`, detail: 'Across all clubs', link: '/admin/returns' });
  res.json({
    gmvTodayCents: today.reduce((s, o) => s + inr(o), 0), ordersToday: today.length,
    feesMonthCents: month.reduce((s, o) => s + inr(o, 'feeCents'), 0),
    clubsByStatus: Object.fromEntries(clubs.map((c) => [c.status, c._count._all])), players, days, alerts
  });
});

// ================= Clubs =================
r.get('/clubs', async (req, res) => {
  const where = {};
  if (req.query.status) where.status = String(req.query.status);
  if (req.query.country) where.country = String(req.query.country);
  if (req.query.q) where.OR = [{ name: { contains: String(req.query.q), mode: 'insensitive' } }, { city: { contains: String(req.query.q), mode: 'insensitive' } }];
  const clubs = await prisma.club.findMany({ where, orderBy: { createdAt: 'desc' } });
  const since = new Date(Date.now() - 7 * 86400000);
  const sla = await slaDate();
  const fx = await fxRates();
  const [gmv, open, late] = await Promise.all([
    prisma.order.groupBy({ by: ['clubId'], where: { createdAt: { gte: since }, status: { not: 'CANCELLED' } }, _sum: { totalCents: true } }),
    prisma.order.groupBy({ by: ['clubId'], where: { channel: 'ONLINE', status: { in: OPEN } }, _count: { _all: true } }),
    prisma.order.groupBy({ by: ['clubId'], where: { channel: 'ONLINE', status: { in: OPEN }, createdAt: { lt: sla } }, _count: { _all: true } })
  ]);
  const m = (rows, f) => Object.fromEntries(rows.map((x) => [x.clubId, f(x)]));
  const g = m(gmv, (x) => x._sum.totalCents || 0), o = m(open, (x) => x._count._all), l = m(late, (x) => x._count._all);
  res.json(clubs.map((c) => ({ ...c, gmv7Cents: g[c.id] || 0, gmv7InrCents: toInr(g[c.id] || 0, c.currency, fx), openOrders: o[c.id] || 0, lateOrders: l[c.id] || 0 })));
});

r.get('/clubs/:id', async (req, res) => {
  const club = await prisma.club.findUnique({
    where: { id: req.params.id },
    include: { staff: { include: { user: { select: { id: true, name: true, email: true } } } }, locations: true }
  });
  if (!club) throw notFound('Club not found');
  const S = await getSettings();
  const since = new Date(Date.now() - 30 * 86400000);
  const [gmv, fees, audits, payouts, products, ordersTotal, payoutsTotal, disputesTotal, poTotal] = await Promise.all([
    prisma.order.aggregate({ where: { clubId: club.id, createdAt: { gte: since }, status: { not: 'CANCELLED' } }, _sum: { totalCents: true }, _count: { _all: true } }),
    prisma.order.aggregate({ where: { clubId: club.id, createdAt: { gte: since } }, _sum: { feeCents: true } }),
    prisma.auditLog.findMany({ where: { clubId: club.id }, orderBy: { createdAt: 'desc' }, take: 30, include: { actor: { select: { name: true } } } }),
    prisma.payout.findMany({ where: { clubId: club.id }, orderBy: { periodEnd: 'desc' }, take: 6 }),
    prisma.product.count({ where: { clubId: club.id, archived: false } }),
    prisma.order.count({ where: { clubId: club.id } }),
    prisma.payout.count({ where: { clubId: club.id } }),
    prisma.dispute.count({ where: { clubId: club.id } }),
    prisma.purchaseOrder.count({ where: { clubId: club.id } })
  ]);
  res.json({
    ...club,
    commission: await commissionFor(club),
    products,
    payouts,
    canDelete: ordersTotal + payoutsTotal + disputesTotal + poTotal === 0,
    historyCounts: { orders: ordersTotal, payouts: payoutsTotal, disputes: disputesTotal, purchaseOrders: poTotal },
    checklist: await onboardingChecklist(club.id),
    gmv30Cents: gmv._sum.totalCents || 0,
    orders30: gmv._count._all,
    fees30Cents: fees._sum.feeCents || 0,
    audits
  });
});

// Create a club for someone (a sales-assisted onboarding): the club, its first location and an owner login.
const createClubSchema = z.object({
  name: z.string().trim().min(2), city: z.string().trim().min(2), country: z.string().length(2), postcode: z.string().trim().min(2),
  sports: z.array(z.enum(ALLOWED_SPORTS)).min(1), ownerName: z.string().trim().min(2), ownerEmail: z.string().trim().toLowerCase().email(),
  status: z.enum(['LIVE', 'ONBOARDING']).default('ONBOARDING')
});
r.post('/clubs', needs('clubs'), async (req, res) => {
  needReason(req);
  const b = parse(createClubSchema, req.body);
  const market = await prisma.market.findUnique({ where: { code: b.country.toUpperCase() } });
  if (!market) throw badRequest('Armerd does not operate in that country yet. Add it under Markets first.');
  const baseSlug = slugifyClub(b.name + '-' + b.city, slugifyClub(b.name, 'club'));
  let slug = baseSlug, n = 2;
  while (await prisma.club.findUnique({ where: { slug } })) slug = `${baseSlug}-${n++}`.slice(0, 48);
  const S = await getSettings();
  const geo = await geocodePostcode(market.code, b.postcode);
  let owner = await prisma.user.findUnique({ where: { email: b.ownerEmail }, include: { rider: { select: { id: true } } } });
  let temp = null;
  if (owner?.isAdmin) throw badRequest('That email belongs to an Armerd team account.');
  if (owner?.rider) throw badRequest('That email belongs to a delivery partner account. Use a different email.');
  if (!owner) { temp = tempPassword(); owner = await prisma.user.create({ data: { name: b.ownerName, email: b.ownerEmail, passwordHash: await bcrypt.hash(temp, 10) } }); }
  const club = await prisma.$transaction(async (tx) => {
    const c = await tx.club.create({ data: {
      slug, name: b.name, city: b.city, country: market.code, postcode: b.postcode, lat: geo?.lat ?? null, lng: geo?.lng ?? null, sports: b.sports,
      status: b.status, currency: market.currency, taxRateBps: market.taxBps, deliveryRadiusMi: market.deliveryRadiusMi, returnWindowDays: S.defaultReturnWindowDays,
      timezone: TIMEZONE[market.code] || 'UTC', shipFeeCents: DELIVERY_FEE[market.code] ?? 0
    } });
    await tx.location.create({ data: { clubId: c.id, name: 'Pro shop', isDefault: true } });
    await tx.clubStaff.create({ data: { clubId: c.id, userId: owner.id, role: 'OWNER' } });
    await ensureClubCategories(tx, c.id, b.sports);
    await ensureStringingService(tx, c.id, market.currency);
    return c;
  }, { timeout: 15000 });
  await audit(req, { clubId: club.id, action: 'admin.club_created', target: club.name, data: { owner: b.ownerEmail } });
  res.status(201).json({ club, tempPassword: temp, located: !!geo });
});

const editClubSchema = z.object({
  name: z.string().trim().min(2).optional(), city: z.string().trim().min(2).optional(), country: z.string().length(2).optional(), postcode: z.string().trim().min(2).optional(),
  sports: z.array(z.enum(ALLOWED_SPORTS)).min(1).optional(), deliveryRadiusMi: z.number().min(0.5).max(40).optional(), taxRateBps: z.number().int().min(0).max(5000).optional(),
  currency: z.string().length(3).optional(), shipFeeCents: z.number().int().min(0).optional(), returnWindowDays: z.number().int().min(0).max(120).optional(),
  lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional(),
  addressLine: z.string().trim().max(160).nullable().optional(), phone: z.string().trim().max(30).nullable().optional(), hours: z.string().trim().max(400).nullable().optional()
});
r.patch('/clubs/:id', needs('clubs'), async (req, res) => {
  needReason(req);
  const b = parse(editClubSchema, req.body);
  const club = await prisma.club.findUnique({ where: { id: req.params.id } });
  if (!club) throw notFound('Club not found');
  const data = { ...b };
  if (b.country) data.country = b.country.toUpperCase();
  if ((b.postcode && b.postcode !== club.postcode) || (b.country && b.country.toUpperCase() !== club.country)) {
    const geo = await geocodePostcode(data.country || club.country, b.postcode || club.postcode);
    if (!geo) throw badRequest('That postcode could not be found in that country, so the club could not be placed on the map.');
    data.lat = geo.lat; data.lng = geo.lng;
  }
  const updated = await prisma.club.update({ where: { id: club.id }, data });
  if (b.sports) await ensureClubCategories(prisma, club.id, updated.sports);
  const changed = Object.keys(b).filter((k) => JSON.stringify(b[k]) !== JSON.stringify(club[k]));
  await audit(req, { clubId: club.id, action: 'admin.club_edited', target: changed.join(', '), data: Object.fromEntries(changed.map((k) => [k, { from: club[k], to: b[k] }])) });
  res.json(updated);
});

r.post('/clubs/:id/upi-qr', needs('clubs'), async (req, res) => {
  needReason(req);
  const { dataUrl } = parse(z.object({ dataUrl: z.string().max(6_000_000) }), req.body);
  const club = await prisma.club.findUnique({ where: { id: req.params.id } });
  if (!club) throw notFound('Club not found');
  const updated = await saveClubUpiQr(club, dataUrl);
  await audit(req, { clubId: club.id, action: 'admin.club_upi_qr_updated', target: club.name });
  res.json({ upiQrUrl: updated.upiQrUrl });
});

r.delete('/clubs/:id/upi-qr', needs('clubs'), async (req, res) => {
  needReason(req);
  const club = await prisma.club.findUnique({ where: { id: req.params.id } });
  if (!club) throw notFound('Club not found');
  await deleteClubUpiQr(club);
  await audit(req, { clubId: club.id, action: 'admin.club_upi_qr_removed', target: club.name });
  res.json({ ok: true });
});

r.post('/clubs/:id/convert-currency', needs('clubs'), async (req, res) => {
  needReason(req);
  const result = await convertClubToInr(req.params.id);
  if (result.converted) {
    await audit(req, {
      clubId: result.club.id,
      action: 'admin.club_currency_converted',
      target: `${result.fromCurrency} -> ${result.toCurrency}`,
      data: { ratio: result.ratio, ...result.updatedCounts }
    });
  }
  res.json(result);
});

// A club's own commission: its own slabs for pickup and/or delivery (null = follow the platform slabs).
r.put('/clubs/:id/commission', needs('finance'), async (req, res) => {
  needReason(req);
  const slab = z.array(z.object({ fromInr: z.number().optional(), fromUsd: z.number().optional(), bps: z.number() })).nullable();
  const b = parse(z.object({ PICKUP: slab, SHIP: slab }), req.body);
  const club = await prisma.club.findUnique({ where: { id: req.params.id } });
  if (!club) throw notFound('Club not found');
  const next = {};
  try {
    if (b.PICKUP) next.PICKUP = checkList(b.PICKUP, 'Pickup');
    if (b.SHIP) next.SHIP = checkList(b.SHIP, 'Delivery');
  } catch (e) { throw badRequest(e.message); }
  await prisma.club.update({ where: { id: club.id }, data: { commissionSlabs: Object.keys(next).length ? next : Prisma.DbNull } });
  await audit(req, { clubId: club.id, action: 'admin.club_commission', target: club.name, data: { before: club.commissionSlabs, after: Object.keys(next).length ? next : null } });
  res.json(await commissionFor({ ...club, commissionSlabs: Object.keys(next).length ? next : null }));
});

// Go-live review: approve, or send it back with feedback the club sees.
r.post('/clubs/:id/review', needs('clubs'), async (req, res) => {
  const b = parse(z.object({ decision: z.enum(['approve', 'reject']), note: z.string().trim().optional() }), req.body);
  if (b.decision === 'reject' && (!b.note || b.note.length < 5)) throw badRequest('Tell the club what to fix');
  const club = await prisma.club.findUnique({ where: { id: req.params.id } });
  if (!club) throw notFound('Club not found');
  if (club.status !== 'REVIEW') throw badRequest('This club is not waiting for review');
  const updated = await prisma.club.update({ where: { id: club.id }, data: { status: b.decision === 'approve' ? 'LIVE' : 'ONBOARDING', reviewNote: b.note || null, reviewedAt: new Date() } });
  await audit(req, { clubId: club.id, action: b.decision === 'approve' ? 'admin.club_approved' : 'admin.club_sent_back', target: club.name, data: { note: b.note } });
  res.json(updated);
});

r.post('/clubs/:id/status', needs('clubs'), async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['LIVE', 'PAUSED', 'ONBOARDING']), reason: z.string().optional() }), req.body);
  needReason(req);
  const club = await prisma.club.update({ where: { id: req.params.id }, data: { status } });
  await audit(req, { clubId: club.id, action: 'admin.club_status', target: status });
  res.json(club);
});

r.post('/clubs/:id/payouts', needs('finance'), async (req, res) => {
  const { held } = parse(z.object({ held: z.boolean(), reason: z.string().optional() }), req.body);
  needReason(req);
  const club = await prisma.club.update({ where: { id: req.params.id }, data: { payoutsHeld: held } });
  await audit(req, { clubId: club.id, action: held ? 'admin.payouts_held' : 'admin.payouts_released' });
  res.json(club);
});

// Make someone else the owner. The previous owner stays on as front desk.
r.post('/clubs/:id/owner', needs('clubs'), async (req, res) => {
  needReason(req);
  const b = parse(z.object({ email: z.string().trim().toLowerCase().email(), name: z.string().trim().min(2).optional() }), req.body);
  const club = await prisma.club.findUnique({ where: { id: req.params.id } });
  if (!club) throw notFound('Club not found');
  let user = await prisma.user.findUnique({ where: { email: b.email }, include: { rider: { select: { id: true } } } });
  let temp = null;
  if (user?.isAdmin) throw badRequest('That email belongs to an Armerd team account.');
  if (user?.rider) throw badRequest('That email belongs to a delivery partner account.');
  if (!user) {
    if (!b.name) throw badRequest('Enter their name so we can create the account');
    temp = tempPassword();
    user = await prisma.user.create({ data: { name: b.name, email: b.email, passwordHash: await bcrypt.hash(temp, 10) } });
  }
  await prisma.$transaction(async (tx) => {
    await tx.clubStaff.updateMany({ where: { clubId: club.id, role: 'OWNER' }, data: { role: 'STAFF' } });
    await tx.clubStaff.upsert({ where: { clubId_userId: { clubId: club.id, userId: user.id } }, update: { role: 'OWNER' }, create: { clubId: club.id, userId: user.id, role: 'OWNER' } });
  });
  await audit(req, { clubId: club.id, action: 'admin.owner_changed', target: b.email });
  res.json({ ok: true, tempPassword: temp });
});

r.delete('/clubs/:id', needs('clubs'), async (req, res) => {
  needReason(req);
  const club = await prisma.club.findUnique({ where: { id: req.params.id } });
  if (!club) throw notFound('Club not found');
  const [orders, payouts, disputes, purchaseOrders] = await Promise.all([
    prisma.order.count({ where: { clubId: club.id } }),
    prisma.payout.count({ where: { clubId: club.id } }),
    prisma.dispute.count({ where: { clubId: club.id } }),
    prisma.purchaseOrder.count({ where: { clubId: club.id } })
  ]);
  if (orders + payouts + disputes + purchaseOrders > 0) {
    throw badRequest('This club already has orders, purchase orders, disputes, or payouts and cannot be deleted. Pause the store instead.');
  }

  const { orphanEmails: deletedOrphanUsers, venueQrs } = await prisma.$transaction(async (tx) => {
    const [staffRows, venueRows] = await Promise.all([
      tx.clubStaff.findMany({ where: { clubId: club.id }, select: { userId: true } }),
      tx.venue.findMany({ where: { clubId: club.id }, select: { upiQrUrl: true } })
    ]);
    const staffUserIds = [...new Set(staffRows.map((s) => s.userId))];
    const venueQrList = venueRows.map((v) => v.upiQrUrl).filter(Boolean);

    // Tier 1: leaf children referencing membership, variant, product, location, or club
    await Promise.all([
      tx.accountEntry.deleteMany({ where: { membership: { clubId: club.id } } }),
      tx.damageLog.deleteMany({ where: { clubId: club.id } }),
      tx.stockMovement.deleteMany({ where: { clubId: club.id } }),
      tx.stringJob.deleteMany({ where: { clubId: club.id } }),
      tx.productImage.deleteMany({ where: { clubId: club.id } }),
      tx.delivery.deleteMany({ where: { clubId: club.id } }),
      tx.closedDay.deleteMany({ where: { clubId: club.id } }),
      tx.clubAlert.deleteMany({ where: { clubId: club.id } }),
      tx.promotion.deleteMany({ where: { clubId: club.id } }),
      tx.cashUp.deleteMany({ where: { clubId: club.id } }),
      tx.catalogRequest.deleteMany({ where: { clubId: club.id } })
    ]);
    // Tier 2: intermediate parents
    await Promise.all([
      tx.venue.deleteMany({ where: { clubId: club.id } }),
      tx.statement.deleteMany({ where: { clubId: club.id } }),
      tx.variant.deleteMany({ where: { clubId: club.id } }),
      tx.vendor.deleteMany({ where: { clubId: club.id } })
    ]);
    // Tier 3: direct Club dependencies
    await Promise.all([
      tx.membership.deleteMany({ where: { clubId: club.id } }),
      tx.product.deleteMany({ where: { clubId: club.id } }),
      tx.clubCategory.deleteMany({ where: { clubId: club.id } }),
      tx.location.deleteMany({ where: { clubId: club.id } }),
      tx.clubStaff.deleteMany({ where: { clubId: club.id } })
    ]);
    // Tier 4: the Club itself
    await tx.club.delete({ where: { id: club.id } });

    const orphanEmails = [];
    if (staffUserIds.length) {
      const users = await tx.user.findMany({
        where: { id: { in: staffUserIds }, isAdmin: false },
        select: {
          id: true,
          email: true,
          rider: { select: { id: true } },
          _count: {
            select: { addresses: true, notifications: true, staff: true, venues: true, memberships: true, orders: true }
          }
        }
      });
      for (const u of users) {
        const externalRefs =
          (u.rider ? 1 : 0) +
          u._count.addresses +
          u._count.notifications +
          u._count.staff +
          u._count.venues +
          u._count.memberships +
          u._count.orders +
          (await tx.auditLog.count({ where: { actorId: u.id, OR: [{ clubId: null }, { clubId: { not: club.id } }] } }));
        if (externalRefs === 0) {
          await tx.auditLog.updateMany({ where: { actorId: u.id, clubId: club.id }, data: { actorId: null } });
          await tx.user.delete({ where: { id: u.id } });
          orphanEmails.push(u.email);
        }
      }
    }
    return { orphanEmails, venueQrs: venueQrList };
  }, { timeout: 30000 });

  await audit(req, { action: 'admin.club_deleted', target: club.name, data: { deletedClubId: club.id, slug: club.slug, deletedOrphanUsers } });
  if (club.upiQrUrl) await removeFile(club.upiQrUrl);
  for (const qr of venueQrs) await removeFile(qr);
  res.json({ ok: true, deletedClubId: club.id, deletedOrphanUsers });
});

// ================= Orders =================
async function ordersWhere(q) {
  const where = {};
  if (q.status) where.status = String(q.status);
  if (q.club) where.clubId = String(q.club);
  if (q.country) where.club = { country: String(q.country) };
  if (q.channel) where.channel = String(q.channel);
  if (q.fulfilment) where.fulfilment = String(q.fulfilment);
  if (q.from || q.to) where.createdAt = { ...(q.from && { gte: new Date(String(q.from)) }), ...(q.to && { lt: new Date(new Date(String(q.to)).getTime() + 86400000) }) };
  if (q.late === '1') Object.assign(where, { channel: 'ONLINE', status: { in: OPEN }, createdAt: { lt: await slaDate() } });
  if (q.returns === '1') where.returns = { some: { status: { in: ['REQUESTED', 'RECEIVED'] } } };
  if (q.q) {
    const n = Number(String(q.q).replace(/\D/g, ''));
    where.OR = [{ customerName: { contains: String(q.q), mode: 'insensitive' } }, { club: { name: { contains: String(q.q), mode: 'insensitive' } } }, ...(n ? [{ seq: n }] : [])];
  }
  return where;
}

r.get('/orders', async (req, res) => {
  const where = await ordersWhere(req.query);
  const csv = req.query.format === 'csv';
  const orders = await prisma.order.findMany({ where, include: orderInclude, orderBy: { createdAt: 'desc' }, take: csv ? 5000 : 200 });
  const sla = await slaDate();
  const rows = orders.map((o) => ({ ...presentOrder(o), commissionBps: o.channel === 'ONLINE' && o.feeCents > 0 ? Math.round((o.feeCents * 10000) / (o.totalCents - o.shipCents)) : 0, late: o.channel === 'ONLINE' && OPEN.includes(o.status) && o.createdAt < sla }));
  if (csv) {
    return sendCsv(res, 'armerd-orders.csv', toCsv(rows, [['Order', 'number'], ['Date', 'createdAt'], ['Club', (o) => o.club.name], ['Currency', (o) => o.club.currency], ['Customer', 'customerName'], ['Channel', 'channel'], ['Fulfilment', 'fulfilment'], ['Status', 'status'], ['Payment', 'paymentMethod'], ['Payment status', 'paymentStatus'], ['Subtotal', (o) => (o.subtotalCents / 100).toFixed(2)], ['Tax', (o) => (o.taxCents / 100).toFixed(2)], ['Delivery', (o) => (o.shipCents / 100).toFixed(2)], ['Total', (o) => (o.totalCents / 100).toFixed(2)], ['Refunded', (o) => (o.refundedCents / 100).toFixed(2)], ['Armerd fee', (o) => (o.feeCents / 100).toFixed(2)]]));
  }
  res.json(rows);
});

// One club's online orders with the commission made on each, for the club's page under Clubs & onboarding.
r.get('/clubs/:id/orders', async (req, res) => {
  const q = req.query;
  const out = await clubOrderRows(req.params.id, { group: String(q.group || ''), fulfilment: String(q.fulfilment || ''), from: q.from && new Date(String(q.from)), to: q.to && new Date(String(q.to)), limit: q.format === 'csv' ? 5000 : 300 });
  if (q.format === 'csv') {
    return sendCsv(res, 'armerd-club-orders.csv', toCsv(out.rows, [['Order', (o) => orderNo(o.seq)], ['Date', 'createdAt'], ['Customer', 'customerName'], ['Type', (o) => (o.fulfilment === 'SHIP' ? 'Delivery' : 'Pickup')], ['Status', 'status'], ['Goods', (o) => (o.goodsCents / 100).toFixed(2)], ['Commission', (o) => (o.feeCents / 100).toFixed(2)], ['Rate %', (o) => (o.feeBps / 100).toFixed(2)], ['Refunded', (o) => (o.refundedCents / 100).toFixed(2)], ['Net to club', (o) => (o.netCents == null ? '' : (o.netCents / 100).toFixed(2))]]));
  }
  res.json(out);
});

r.get('/orders/:id', async (req, res) => {
  const o = await prisma.order.findUnique({ where: { id: req.params.id }, include: orderInclude });
  if (!o) throw notFound('Order not found');
  const audits = await prisma.auditLog.findMany({ where: { target: o.id }, orderBy: { createdAt: 'desc' }, include: { actor: { select: { name: true } } } });
  res.json({ ...presentOrder(o), audits });
});

r.post('/orders/:id/advance', needs('orders'), async (req, res) => {
  needReason(req);
  const body = parse(z.object({ collectWith: z.enum(['CARD', 'CASH', 'UPI', 'ACCOUNT']).optional(), reason: z.string() }), req.body);
  const o = await advanceOrder(req.params.id, { actorKind: 'ADMIN', actorName: actorName(req), collectWith: body.collectWith, note: 'by Armerd: ' + req.adminReason, manualReason: 'Armerd admin: ' + req.adminReason, canOverride: true });
  await audit(req, { clubId: o.clubId, action: 'admin.order_advanced', target: o.id });
  res.json({ ok: true });
});

r.post('/orders/:id/cancel', needs('orders'), async (req, res) => {
  needReason(req);
  const o = await cancelOrder(req.params.id, { actorKind: 'ADMIN', actorName: actorName(req), reason: 'by Armerd: ' + req.adminReason, userId: req.user.id });
  await audit(req, { clubId: o.clubId, action: 'admin.order_cancelled', target: o.id });
  res.json({ ok: true });
});

r.post('/orders/:id/note', needs('orders'), async (req, res) => {
  const { message } = parse(z.object({ message: z.string().trim().min(2) }), req.body);
  const o = await prisma.order.findUnique({ where: { id: req.params.id } });
  if (!o) throw notFound('Order not found');
  await event(prisma, o.id, message, 'ADMIN', actorName(req));
  await audit(req, { clubId: o.clubId, action: 'admin.order_note', target: o.id, data: { message } });
  res.json({ ok: true });
});

// ================= Users, by type =================
// player: shops only · club_admin: owns a club · front_desk: staff at a club (never an owner) · team: Armerd admins
const TYPE_WHERE = {
  player: { isAdmin: false, staff: { none: {} }, rider: null },
  rider: { rider: { isNot: null } },
  club_admin: { isAdmin: false, staff: { some: { role: 'OWNER' } } },
  front_desk: { isAdmin: false, staff: { some: { role: 'STAFF' } }, NOT: { staff: { some: { role: 'OWNER' } } } },
  team: { isAdmin: true }
};

r.get('/users', async (req, res) => {
  const type = TYPE_WHERE[req.query.type] ? String(req.query.type) : 'player';
  const q = String(req.query.q || '').trim();
  const search = q ? { OR: [{ name: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }, { phone: { contains: q } }] } : {};
  const take = Math.min(Number(req.query.limit) || 100, 500);
  const [counts, users] = await Promise.all([
    Promise.all(Object.entries(TYPE_WHERE).map(async ([k, w]) => [k, await prisma.user.count({ where: w })])),
    prisma.user.findMany({
      where: { AND: [TYPE_WHERE[type], search] }, orderBy: { createdAt: 'desc' }, take,
      include: { staff: { include: { club: { select: { id: true, name: true, country: true } } } }, memberships: { include: { club: { select: { name: true } } } }, _count: { select: { orders: true } } }
    })
  ]);
  const rows = users.map((u) => ({
    ...publicUser(u), suspended: u.suspended, createdAt: u.createdAt, orders: u._count.orders,
    staffAt: u.staff.map((s) => ({ clubId: s.club.id, club: s.club.name, country: s.club.country, role: s.role })),
    memberOf: u.memberships.map((m) => ({ club: m.club.name, memberNo: m.memberNo, isMember: m.isMember, balanceCents: m.balanceCents }))
  }));
  if (req.query.format === 'csv') {
    return sendCsv(res, `armerd-${type}.csv`, toCsv(rows, [['Name', 'name'], ['Email', 'email'], ['Phone', 'phone'], ['Type', () => type], ['Clubs', (u) => u.staffAt.map((s) => `${s.club} (${s.role})`).join('; ')], ['Orders', 'orders'], ['Suspended', (u) => (u.suspended ? 'yes' : '')], ['Joined', 'createdAt']]));
  }
  res.json({ type, counts: Object.fromEntries(counts), users: rows });
});

r.get('/users/:id', async (req, res) => {
  const u = await prisma.user.findUnique({
    where: { id: req.params.id },
    include: {
      rider: { select: { id: true } },
      staff: { include: { club: { select: { id: true, name: true, country: true, currency: true } } } },
      memberships: { include: { club: { select: { id: true, name: true, currency: true } } } }
    }
  });
  if (!u) throw notFound('User not found');
  const [orders, audits] = await Promise.all([
    prisma.order.findMany({ where: { customerId: u.id }, orderBy: { createdAt: 'desc' }, take: 20, include: { club: { select: { name: true, currency: true } } } }),
    prisma.auditLog.findMany({ where: { OR: [{ actorId: u.id }, { target: u.email }] }, orderBy: { createdAt: 'desc' }, take: 25, include: { actor: { select: { name: true } } } })
  ]);
  const type = u.isAdmin ? 'team' : u.rider ? 'rider' : u.staff.some((s) => s.role === 'OWNER') ? 'club_admin' : u.staff.length ? 'front_desk' : 'player';
  res.json({ ...publicUser(u), type, suspended: u.suspended, createdAt: u.createdAt, staff: u.staff, memberships: u.memberships, orders: orders.map((o) => ({ ...o, number: orderNo(o.seq) })), audits });
});

r.post('/users/:id/suspend', needs('users'), async (req, res) => {
  const { suspended } = parse(z.object({ suspended: z.boolean(), reason: z.string().optional() }), req.body);
  needReason(req);
  if (req.params.id === req.user.id) throw badRequest('You cannot suspend yourself');
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw notFound('User not found');
  if (target.isAdmin && !can(req.user, 'team')) throw badRequest('Only a Super admin can suspend Armerd team accounts');
  const u = await prisma.user.update({ where: { id: req.params.id }, data: { suspended, ...(suspended && { tokenVersion: { increment: 1 } }) } });
  await audit(req, { action: suspended ? 'admin.user_suspended' : 'admin.user_restored', target: u.email });
  res.json({ ok: true });
});

// Gives the person a new temporary password (shown once). Until they change it they can still sign in with it.
r.post('/users/:id/reset-password', needs('users'), async (req, res) => {
  needReason(req);
  const u = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!u) throw notFound('User not found');
  if (u.isAdmin && !can(req.user, 'team')) throw badRequest('Only a Super admin can reset Armerd team passwords');
  const temp = tempPassword();
  await prisma.user.update({ where: { id: u.id }, data: { passwordHash: await bcrypt.hash(temp, 10), tokenVersion: { increment: 1 } } });
  await audit(req, { action: 'admin.password_reset', target: u.email });
  res.json({ tempPassword: temp });
});

// ---- the Armerd team ----
const teamRole = z.enum(['SUPER', 'OPS', 'SUPPORT', 'FINANCE']);
async function lastSuper(exceptId) { return (await prisma.user.count({ where: { isAdmin: true, id: { not: exceptId }, OR: [{ adminRole: 'SUPER' }, { adminRole: null }] } })) === 0; }

r.post('/team', needs('team'), async (req, res) => {
  needReason(req);
  const b = parse(z.object({ name: z.string().trim().min(2), email: z.string().trim().toLowerCase().email(), adminRole: teamRole }), req.body);
  if (await prisma.user.findUnique({ where: { email: b.email } })) throw badRequest('That email already has an account. Armerd team accounts must be new.');
  const temp = tempPassword();
  const u = await prisma.user.create({ data: { name: b.name, email: b.email, passwordHash: await bcrypt.hash(temp, 10), isAdmin: true, adminRole: b.adminRole } });
  await audit(req, { action: 'admin.team_invited', target: u.email, data: { role: b.adminRole } });
  res.status(201).json({ id: u.id, tempPassword: temp });
});

r.patch('/team/:id', needs('team'), async (req, res) => {
  needReason(req);
  const { adminRole } = parse(z.object({ adminRole: teamRole }), req.body);
  const u = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!u?.isAdmin) throw notFound('Team member not found');
  if (adminRole !== 'SUPER' && (u.adminRole === 'SUPER' || !u.adminRole) && (await lastSuper(u.id))) throw badRequest('Armerd needs at least one Super admin');
  await prisma.user.update({ where: { id: u.id }, data: { adminRole } });
  await audit(req, { action: 'admin.team_role', target: u.email, data: { from: u.adminRole, to: adminRole } });
  res.json({ ok: true });
});

// A team member lost their phone and their recovery codes: a Super admin switches their two-step sign-in off. They set it
// up again the next time they sign in (required in production).
r.post('/team/:id/reset-mfa', needs('team'), async (req, res) => {
  needReason(req);
  if (req.params.id === req.user.id) throw badRequest('Turn off your own two-step sign-in from the Security page.');
  const u = await prisma.user.findFirst({ where: { id: req.params.id, isAdmin: true } });
  if (!u) throw notFound('Team member not found');
  await prisma.user.update({ where: { id: u.id }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, recoveryCodes: null, mfaFails: 0, mfaLockUntil: null } });
  await audit(req, { action: 'admin.mfa_reset', target: u.email, data: { reason: req.adminReason } });
  res.json({ ok: true });
});

r.delete('/team/:id', needs('team'), async (req, res) => {
  needReason(req);
  const u = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!u?.isAdmin) throw notFound('Team member not found');
  if (u.id === req.user.id) throw badRequest('You cannot remove your own admin access');
  if ((u.adminRole === 'SUPER' || !u.adminRole) && (await lastSuper(u.id))) throw badRequest('Armerd needs at least one Super admin');
  await prisma.user.update({
    where: { id: u.id },
    data: { isAdmin: false, adminRole: null, totpSecret: null, totpEnabledAt: null, totpLastStep: null, recoveryCodes: null, mfaFails: 0, mfaLockUntil: null, tokenVersion: { increment: 1 } }
  });
  await audit(req, { action: 'admin.team_removed', target: u.email });
  res.json({ ok: true });
});

r.get('/roles', (_req, res) => res.json(ADMIN_ROLES));

// ================= Audit log =================
r.get('/audit', async (req, res) => {
  const { clubId, kind, action, from, to, q } = req.query;
  const where = {};
  if (clubId) where.clubId = String(clubId);
  if (kind) where.actorKind = String(kind);
  if (action) where.action = { contains: String(action), mode: 'insensitive' };
  if (from || to) where.createdAt = { ...(from && { gte: new Date(String(from)) }), ...(to && { lt: new Date(new Date(String(to)).getTime() + 86400000) }) };
  if (q) where.OR = [{ target: { contains: String(q), mode: 'insensitive' } }, { reason: { contains: String(q), mode: 'insensitive' } }, { actor: { name: { contains: String(q), mode: 'insensitive' } } }, { actor: { email: { contains: String(q), mode: 'insensitive' } } }];
  const csv = req.query.format === 'csv';
  const rows = await prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, take: csv ? 5000 : 300, include: { actor: { select: { name: true, email: true } } } });
  if (csv) return sendCsv(res, 'armerd-audit-log.csv', toCsv(rows, [['When', 'createdAt'], ['Actor', (a) => a.actor?.name || 'System'], ['Actor email', (a) => a.actor?.email || ''], ['Kind', 'actorKind'], ['Action', 'action'], ['Target', 'target'], ['Reason', 'reason']]));
  res.json(rows);
});

export default r;
