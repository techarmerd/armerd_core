import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest } from '../lib/http.js';
import { requireModule } from '../lib/features.js';
import { roles, isOwner, staffVenueLocationId } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { stockFor, venueLocationIds } from '../lib/stock.js';
import { presentOrder } from '../lib/orders.js';

const r = Router({ mergeParams: true });
const manage = roles('OWNER', 'STAFF');
const ownerOnly = roles('OWNER'); // credit limits, bulk imports and statement runs

const membersOnly = requireModule('members');

// ---------- Members ----------
r.get('/members', membersOnly, async (req, res) => {
  const q = String(req.query.q || '').trim();
  const where = { clubId: req.club.id, isMember: true };
  if (q) where.OR = [{ name: { contains: q, mode: 'insensitive' } }, { memberNo: { contains: q, mode: 'insensitive' } }, { email: { contains: q, mode: 'insensitive' } }];
  const [members, totals] = await Promise.all([
    prisma.membership.findMany({ where, orderBy: [{ balanceCents: 'desc' }, { name: 'asc' }], take: 300, include: { user: { select: { id: true } } } }),
    prisma.membership.aggregate({ where: { clubId: req.club.id, isMember: true }, _sum: { balanceCents: true }, _count: { _all: true } })
  ]);
  res.json({ members, owedCents: totals._sum.balanceCents || 0, count: totals._count._all });
});

const memberSchema = z.object({
  memberNo: z.string().trim().min(1),
  name: z.string().trim().min(2),
  email: z.string().trim().email().optional().or(z.literal('')),
  limitCents: z.number().int().min(0).optional()
});

r.post('/members', membersOnly, manage, async (req, res) => {
  const b = parse(memberSchema, req.body);
  const m = await prisma.membership.create({ data: { clubId: req.club.id, memberNo: b.memberNo, name: b.name, email: b.email || null, limitCents: b.limitCents ?? 30000 } });
  await audit(req, { clubId: req.club.id, action: 'member.created', target: b.memberNo });
  res.status(201).json(m);
});

r.post('/members/import', membersOnly, ownerOnly, async (req, res) => {
  const { rows } = parse(z.object({ rows: z.array(memberSchema).min(1).max(10000) }), req.body);
  const result = await prisma.membership.createMany({
    data: rows.map((b) => ({ clubId: req.club.id, memberNo: b.memberNo, name: b.name, email: b.email || null, limitCents: b.limitCents ?? 30000 })),
    skipDuplicates: true
  });
  await audit(req, { clubId: req.club.id, action: 'members.imported', data: { count: result.count } });
  res.json({ imported: result.count, skipped: rows.length - result.count });
});

r.get('/members/:id', membersOnly, async (req, res) => {
  const m = await prisma.membership.findFirst({
    where: { id: req.params.id, clubId: req.club.id },
    include: { entries: { orderBy: { createdAt: 'desc' }, take: 100 }, statements: { orderBy: { createdAt: 'desc' } } }
  });
  if (!m) throw notFound('Member not found');
  res.json(m);
});

r.patch('/members/:id', membersOnly, ownerOnly, async (req, res) => {
  const b = parse(z.object({ limitCents: z.number().int().min(0).optional(), name: z.string().trim().min(2).optional(), email: z.string().email().optional() }), req.body);
  const m = await prisma.membership.updateMany({ where: { id: req.params.id, clubId: req.club.id }, data: b });
  if (!m.count) throw notFound('Member not found');
  res.json({ ok: true });
});

// Records money received against a member account (card on file, cash at desk, bank transfer).
r.post('/members/:id/payments', membersOnly, async (req, res) => {
  const b = parse(z.object({ amountCents: z.number().int().positive(), method: z.enum(['CARD', 'CASH', 'TRANSFER']) }), req.body);
  const m = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'member:' + req.params.id}))`;
    const member = await tx.membership.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
    if (!member) throw notFound('Member not found');
    if (b.amountCents > member.balanceCents) throw badRequest('That is more than the account owes');
    await tx.accountEntry.create({ data: { membershipId: member.id, amountCents: -b.amountCents, description: 'Payment · ' + b.method.toLowerCase() } });
    await tx.membership.update({ where: { id: member.id }, data: { balanceCents: { decrement: b.amountCents } } });
    const open = await tx.statement.findMany({ where: { membershipId: member.id, status: 'OPEN' }, orderBy: { createdAt: 'asc' } });
    let rem = b.amountCents;
    for (const st of open) {
      if (rem < st.totalCents) break;
      await tx.statement.update({ where: { id: st.id }, data: { status: 'PAID' } });
      rem -= st.totalCents;
    }
    return member;
  });
  await audit(req, { clubId: req.club.id, action: 'member.payment', target: m.memberNo, data: b });
  res.json({ ok: true });
});

// ---------- Statements ----------
// Groups every not-yet-billed account entry into one statement per member with a balance.
r.post('/statements/run', membersOnly, ownerOnly, async (req, res) => {
  const members = await prisma.membership.findMany({ where: { clubId: req.club.id, isMember: true, balanceCents: { gt: 0 } } });
  let created = 0;
  for (const m of members) {
    await prisma.$transaction(async (tx) => {
      const st = await tx.statement.create({ data: { clubId: req.club.id, membershipId: m.id, totalCents: m.balanceCents } });
      await tx.accountEntry.updateMany({ where: { membershipId: m.id, statementId: null }, data: { statementId: st.id } });
    });
    created++;
  }
  await audit(req, { clubId: req.club.id, action: 'statements.run', data: { created } });
  res.json({ created });
});

r.get('/statements', membersOnly, async (req, res) => {
  res.json(await prisma.statement.findMany({
    where: { clubId: req.club.id }, orderBy: { createdAt: 'desc' }, take: 300,
    include: { membership: { select: { name: true, memberNo: true } } }
  }));
});

// ---------- Dashboard ----------
r.get('/dashboard', async (req, res) => {
  const clubId = req.club.id;
  const owner = isOwner(req);
  const staffLocId = staffVenueLocationId(req);
  const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
  const start7 = new Date(startToday); start7.setDate(start7.getDate() - 6);

  const [recent7, openOnline, stringing, variants, recent, returnsOpen, venueCount, stock] = await Promise.all([
    prisma.order.findMany({ where: { clubId, createdAt: { gte: start7 }, status: { not: 'CANCELLED' } }, select: { createdAt: true, totalCents: true, channel: true, paymentMethod: true } }),
    prisma.order.count({ where: { clubId, channel: 'ONLINE', status: { in: ['NEW', 'PICKING', 'READY'] } } }),
    prisma.stringJob.groupBy({ by: ['status'], where: { clubId, status: { not: 'COLLECTED' } }, _count: { _all: true } }),
    prisma.variant.findMany({ where: { clubId, isService: false, product: { archived: false } }, select: { id: true, productId: true, options: true, sku: true, unit: true, reorderPoint: true, product: { select: { name: true } } } }),
    prisma.order.findMany({ where: { clubId }, orderBy: { createdAt: 'desc' }, take: 8, select: { id: true, seq: true, channel: true, fulfilment: true, paymentMethod: true, customerName: true, totalCents: true, status: true, createdAt: true, lines: { select: { id: true, name: true } } } }),
    prisma.returnRequest.count({ where: { clubId, status: { in: ['REQUESTED', 'RECEIVED'] } } }),
    owner ? prisma.venue.count({ where: { clubId } }) : Promise.resolve(undefined),
    (async () => {
      const effectiveLoc = staffLocId || await (async () => {
        const vLocs = await venueLocationIds(clubId);
        return vLocs.length ? vLocs : null;
      })();
      return stockFor(clubId, undefined, prisma, effectiveLoc);
    })()
  ]);

  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(start7); d.setDate(d.getDate() + i);
    days.push({ day: d.toLocaleDateString('en-US', { weekday: 'short' }), date: d.toDateString(), POS: 0, ONLINE: 0, ACCOUNT: 0 });
  }
  const today = { total: 0, POS: 0, ONLINE: 0, ACCOUNT: 0, count: 0 };
  for (const o of recent7) {
    const key = o.paymentMethod === 'ACCOUNT' ? 'ACCOUNT' : o.channel;
    const day = days.find((d) => d.date === o.createdAt.toDateString());
    if (day) day[key] += o.totalCents;
    if (o.createdAt >= startToday) { today.total += o.totalCents; today[key] += o.totalCents; today.count++; }
  }
  const low = variants
    .map((v) => ({ id: v.id, productId: v.productId, name: v.product.name, options: v.options, sku: v.sku, unit: v.unit, stock: stock[v.id]?.total ?? 0, reorderPoint: v.reorderPoint }))
    .filter((v) => v.stock <= v.reorderPoint)
    .sort((a, b) => a.stock - b.stock);

  res.json({
    today, days, openOnline, returnsOpen,
    ...(owner ? { venueCount } : {}),
    stringing: Object.fromEntries(stringing.map((s) => [s.status, s._count._all])),
    lowStock: low.slice(0, 8), lowStockCount: low.length,
    recent: recent.map(presentOrder)
  });
});

export default r;
