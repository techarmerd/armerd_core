import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest } from '../lib/http.js';
import { needs } from '../lib/perms.js';
import { audit } from '../lib/audit.js';
import { notify } from '../lib/notify.js';
import { ALLOWED_SPORTS } from '../lib/taxonomy.js';

// The master catalogue, run by Armerd admins (clubs only read it, see /api/clubs/:id/catalog).
const r = Router();
const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Pro', 'All levels'];
const keyOf = (sport, brand, name) => `${sport}|${brand}|${name}`.toLowerCase();

async function resolveCatalogRefs(sport, category, templateId) {
  const sp = await prisma.sport.findUnique({ where: { name: sport } });
  const tpl = templateId
    ? await prisma.categoryTemplate.findUnique({ where: { id: templateId } })
    : await prisma.categoryTemplate.findFirst({ where: { sport, name: { equals: category, mode: 'insensitive' } } });
  return { sportId: sp?.id || null, templateId: tpl?.id || null };
}

r.get('/catalog', async (req, res) => {
  const { sport, category, brand, level, active, q } = req.query;
  const limit = Math.min(Math.max(Number(req.query.limit) || 40, 1), 200);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const where = {};
  if (sport) where.sport = String(sport);
  if (category) where.category = String(category);
  if (brand) where.brand = String(brand);
  if (level) where.level = String(level);
  if (active === '1') where.active = true;
  if (active === '0') where.active = false;
  if (q) where.AND = String(q).trim().split(/\s+/).slice(0, 5).map((w) => ({ OR: [{ name: { contains: w, mode: 'insensitive' } }, { brand: { contains: w, mode: 'insensitive' } }, { category: { contains: w, mode: 'insensitive' } }] }));
  const [total, items, cats, sports, templates, stocked] = await Promise.all([
    prisma.catalogItem.count({ where }),
    prisma.catalogItem.findMany({ where, include: { template: true }, orderBy: [{ sport: 'asc' }, { category: 'asc' }, { brand: 'asc' }, { name: 'asc' }], skip: offset, take: limit }),
    prisma.catalogItem.findMany({ where: sport ? { sport: String(sport) } : {}, distinct: ['category'], select: { category: true }, orderBy: { category: 'asc' } }),
    prisma.catalogItem.groupBy({ by: ['sport'], _count: { _all: true } }),
    prisma.categoryTemplate.findMany({ where: { active: true }, orderBy: [{ sport: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }] }),
    prisma.product.groupBy({ by: ['brand', 'name', 'sport'], where: { archived: false }, _count: { _all: true } })
  ]);
  const clubs = new Map(stocked.map((s) => [keyOf(s.sport, s.brand || '', s.name), s._count._all]));
  res.json({
    total, categories: cats.map((c) => c.category), sports: sports.map((s) => ({ sport: s.sport, count: s._count._all })), templates,
    items: items.map((i) => ({ ...i, clubs: clubs.get(keyOf(i.sport, i.brand, i.name)) || 0 }))
  });
});

const variantSchema = z.object({ options: z.record(z.string()).default({}) });
const itemSchema = z.object({
  sport: z.enum(ALLOWED_SPORTS), category: z.string().trim().min(2), brand: z.string().trim().min(1), name: z.string().trim().min(2),
  model: z.string().trim().nullable().optional(),
  templateId: z.string().nullable().optional(),
  level: z.enum(LEVELS).nullable().optional(), description: z.string().trim().nullable().optional(),
  suggestedCents: z.number().int().min(1, 'Enter a suggested price'), variants: z.array(variantSchema).min(1).default([{ options: {} }]),
  attributes: z.record(z.any()).default({}),
  allowStringing: z.boolean().default(false)
});

r.post('/catalog', needs('catalog'), async (req, res) => {
  const b = parse(itemSchema, req.body);
  const key = keyOf(b.sport, b.brand, b.name);
  if (await prisma.catalogItem.findUnique({ where: { key } })) throw badRequest(`${b.brand} ${b.name} is already in the catalogue for ${b.sport}.`);
  const refs = await resolveCatalogRefs(b.sport, b.category, b.templateId);
  const item = await prisma.catalogItem.create({ data: { key, ...b, ...refs, model: b.model || b.name } });
  await audit(req, { action: 'admin.catalog_created', target: `${b.brand} ${b.name}` });
  res.status(201).json(item);
});

r.patch('/catalog/:id', needs('catalog'), async (req, res) => {
  const b = parse(itemSchema.partial().extend({ active: z.boolean().optional() }), req.body);
  const item = await prisma.catalogItem.findUnique({ where: { id: req.params.id } });
  if (!item) throw notFound('Catalogue item not found');
  const next = { ...item, ...b };
  const key = keyOf(next.sport, next.brand, next.name);
  if (key !== item.key && (await prisma.catalogItem.findUnique({ where: { key } }))) throw badRequest('Another catalogue item already has that sport, brand and name.');
  const refs = await resolveCatalogRefs(next.sport, next.category, b.templateId !== undefined ? b.templateId : item.templateId);
  const updated = await prisma.catalogItem.update({ where: { id: item.id }, data: { ...b, ...refs, key } });
  await audit(req, { action: b.active === false ? 'admin.catalog_retired' : b.active === true ? 'admin.catalog_restored' : 'admin.catalog_edited', target: `${item.brand} ${item.name}` });
  res.json(updated);
});

// Bulk add / update from a spreadsheet. One row per variant; rows with the same sport + brand + name make one item.
const importRow = z.object({
  sport: z.string().trim().min(2), category: z.string().trim().min(2), brand: z.string().trim().min(1), name: z.string().trim().min(2),
  level: z.string().trim().optional().default(''), price: z.coerce.number().positive(),
  option1Name: z.string().trim().optional().default(''), option1: z.string().trim().optional().default(''),
  option2Name: z.string().trim().optional().default(''), option2: z.string().trim().optional().default(''),
  allowStringing: z.string().trim().optional().default('')
});
r.post('/catalog/import', needs('catalog'), async (req, res) => {
  const { rows } = parse(z.object({ rows: z.array(importRow).min(1).max(5000) }), req.body);
  const groups = new Map();
  for (const row of rows) {
    const k = keyOf(row.sport, row.brand, row.name);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(row);
  }
  let created = 0, updated = 0, skipped = 0;
  for (const [key, g] of groups) {
    const first = g[0];
    const level = LEVELS.find((l) => l.toLowerCase() === first.level.toLowerCase()) || null;
    const variants = g.map((x) => ({ options: { ...(x.option1Name && x.option1 && { [x.option1Name]: x.option1 }), ...(x.option2Name && x.option2 && { [x.option2Name]: x.option2 }) } }));
    const refs = await resolveCatalogRefs(first.sport, first.category);
    const data = { sport: first.sport, category: first.category, brand: first.brand, name: first.name, model: first.name, ...refs, level, suggestedCents: Math.round(first.price * 100), variants, allowStringing: /^(y|yes|true|1)$/i.test(first.allowStringing) };
    const found = await prisma.catalogItem.findUnique({ where: { key } });
    if (found) { await prisma.catalogItem.update({ where: { key }, data }); updated++; }
    else if (data.suggestedCents > 0) { await prisma.catalogItem.create({ data: { key, ...data } }); created++; } else skipped++;
  }
  await audit(req, { action: 'admin.catalog_import', target: `${created} added, ${updated} updated` });
  res.json({ created, updated, skipped, total: groups.size });
});

// ---------- Club requests for items that aren't in the catalogue ----------
r.get('/catalog-requests', async (req, res) => {
  const status = req.query.status ? String(req.query.status) : undefined;
  const rows = await prisma.catalogRequest.findMany({ where: status ? { status } : {}, orderBy: { createdAt: 'desc' }, take: 200, include: { club: { select: { id: true, name: true, city: true, country: true } } } });
  const users = await prisma.user.findMany({ where: { id: { in: rows.map((x) => x.requestedById).filter(Boolean) } }, select: { id: true, name: true } });
  const nameOf = Object.fromEntries(users.map((u) => [u.id, u.name]));
  res.json(rows.map((x) => ({ ...x, requestedBy: nameOf[x.requestedById] || null })));
});

r.post('/catalog-requests/:id/approve', needs('catalog'), async (req, res) => {
  const b = parse(z.object({
    suggestedCents: z.number().int().min(1, 'Enter a suggested price'), level: z.enum(LEVELS).nullable().optional(),
    variants: z.array(variantSchema).min(1).default([{ options: {} }]), allowStringing: z.boolean().default(false), adminNote: z.string().trim().optional()
  }), req.body);
  const rq = await prisma.catalogRequest.findUnique({ where: { id: req.params.id }, include: { club: true } });
  if (!rq) throw notFound('Request not found');
  if (rq.status !== 'PENDING') throw badRequest('This request has already been handled');
  const key = keyOf(rq.sport, rq.brand, rq.name);
  const refs = await resolveCatalogRefs(rq.sport, rq.category);
  const item = (await prisma.catalogItem.findUnique({ where: { key } }))
    || (await prisma.catalogItem.create({ data: { key, sport: rq.sport, category: rq.category, brand: rq.brand, name: rq.name, model: rq.name, ...refs, level: b.level || null, suggestedCents: b.suggestedCents, variants: b.variants, allowStringing: b.allowStringing } }));
  await prisma.catalogRequest.update({ where: { id: rq.id }, data: { status: 'APPROVED', catalogItemId: item.id, adminNote: b.adminNote || null, resolvedAt: new Date() } });
  await audit(req, { clubId: rq.clubId, action: 'admin.catalog_request_approved', target: `${rq.brand} ${rq.name}` });
  const owner = await prisma.clubStaff.findFirst({ where: { clubId: rq.clubId, role: 'OWNER' }, include: { user: true } });
  notify(owner?.user?.email, `${rq.brand} ${rq.name} is now in the Armerd catalogue. Add it to your shop from Inventory.`);
  res.json({ ok: true, itemId: item.id });
});

r.post('/catalog-requests/:id/reject', needs('catalog'), async (req, res) => {
  const { adminNote } = parse(z.object({ adminNote: z.string().trim().min(3, 'Tell the club why') }), req.body);
  const rq = await prisma.catalogRequest.findUnique({ where: { id: req.params.id } });
  if (!rq) throw notFound('Request not found');
  if (rq.status !== 'PENDING') throw badRequest('This request has already been handled');
  await prisma.catalogRequest.update({ where: { id: rq.id }, data: { status: 'REJECTED', adminNote, resolvedAt: new Date() } });
  await audit(req, { clubId: rq.clubId, action: 'admin.catalog_request_rejected', target: `${rq.brand} ${rq.name}` });
  res.json({ ok: true });
});

export default r;
