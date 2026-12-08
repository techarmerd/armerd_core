import { Router } from 'express';
import { geocodePostcode } from '../lib/geo.js';
import { config } from '../lib/config.js';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, badRequest } from '../lib/http.js';
import { requireAuth, roles } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { payments } from '../lib/payments.js';
import { getClubModules } from '../lib/features.js';
import { ALLOWED_SPORTS, ensureClubCategories, slugifyCategory } from '../lib/taxonomy.js';

// ---- Routes that do not need an existing club ----
export const clubsPublic = Router();

const createSchema = z.object({
  name: z.string().trim().min(2, 'Enter the club name'),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,40}$/, 'Store link can use lowercase letters, numbers and dashes'),
  city: z.string().trim().optional(),
  country: z.string().trim().toUpperCase().length(2, 'Choose the club’s country').default('IN'),
  postcode: z.string().trim().min(3, 'Enter the club’s pincode or postcode').max(12),
  sports: z.array(z.enum(ALLOWED_SPORTS)).min(1, 'Pick at least one sport (Badminton or Pickleball)')
});

// What a new club starts with, by country: its clock and Armerd's delivery fee. Currency and tax come from the market.
const TIMEZONE = { IN: 'Asia/Kolkata', GB: 'Europe/London', US: 'America/Los_Angeles', AU: 'Australia/Sydney', CA: 'America/Toronto' };
const DELIVERY_FEE = { IN: 4900, GB: 500, US: 895, AU: 800, CA: 900 }; // in the market's minor units

clubsPublic.post('/', requireAuth, async (req, res) => {
  const body = parse(createSchema, req.body);
  const market = await prisma.market.findUnique({ where: { code: body.country } });
  if (!market || !market.enabled) throw badRequest('Armerd isn’t open in that country yet.');
  // Place the club on the map from its pincode. If the lookup is down it's saved without a position and the setup
  // checklist keeps asking for it, so a club is never live without being findable.
  const geo = await geocodePostcode(body.country, body.postcode);
  const club = await prisma.$transaction(async (tx) => {
    const c = await tx.club.create({ data: {
      name: body.name, slug: body.slug, city: body.city || geo?.city || null, sports: body.sports,
      country: body.country, currency: market.currency, taxRateBps: market.taxBps, deliveryRadiusMi: market.deliveryRadiusMi,
      timezone: TIMEZONE[body.country] || 'UTC', shipFeeCents: DELIVERY_FEE[body.country] ?? 0,
      postcode: body.postcode, lat: geo?.lat ?? null, lng: geo?.lng ?? null
    } });
    await tx.location.create({ data: { clubId: c.id, name: 'Pro shop', isDefault: true } });
    await tx.clubStaff.create({ data: { clubId: c.id, userId: req.user.id, role: 'OWNER' } });
    await ensureClubCategories(tx, c.id, body.sports);
    await tx.product.create({
      data: {
        clubId: c.id, name: 'Stringing service', sport: 'Service', category: 'Service', sellOnline: false,
        variants: { create: [{ clubId: c.id, sku: 'SVC-STRING', priceCents: 2800, isService: true }] }
      }
    });
    return c;
  }, { timeout: 15000 });
  req.actorKind = 'STAFF';
  await audit(req, { clubId: club.id, action: 'club.created', target: club.slug });
  res.status(201).json({ ...club, locationFound: club.lat != null });
});

clubsPublic.get('/sports', async (_req, res) => {
  res.json(await prisma.sport.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }));
});

clubsPublic.get('/templates', async (req, res) => {
  const where = { active: true };
  if (req.query.sport) where.sport = String(req.query.sport);
  res.json(await prisma.categoryTemplate.findMany({ where, orderBy: [{ sport: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }] }));
});

// ---- Routes scoped to /api/clubs/:clubId (clubAccess already ran) ----
export const clubScoped = Router({ mergeParams: true });

export async function onboardingChecklist(clubId) {
  const [club, products, staff, members, mods] = await Promise.all([
    prisma.club.findUnique({ where: { id: clubId } }),
    prisma.product.count({ where: { clubId, archived: false, NOT: { category: 'Service' } } }),
    prisma.clubStaff.count({ where: { clubId } }),
    prisma.membership.count({ where: { clubId, isMember: true } }),
    getClubModules()
  ]);
  return [
    { key: 'details', label: 'Club details', done: true, required: true },
    { key: 'sports', label: 'Sports & locations', done: club.sports.length > 0, required: true },
    { key: 'location', label: 'Club location (pincode)', done: club.lat != null && !!club.postcode, required: true, detail: club.lat != null ? club.postcode : 'Add your pincode under Team & settings' },
    // Online payments aren't live yet, so there's nothing to connect; this becomes required when they are.
    { key: 'payments', label: 'Payments & payouts', done: !!club.stripeAccountId, required: config.payments !== 'off', detail: config.payments === 'off' ? 'Not needed until online payments open' : undefined },
    { key: 'inventory', label: 'Import inventory', done: products > 0, required: true, detail: products + ' products' },
    { key: 'staff', label: 'Invite staff', done: staff > 1, required: false, detail: staff + ' people' },
    ...(mods.members ? [{ key: 'members', label: 'Import members', done: members > 0, required: false, detail: members + ' members' }] : [])
  ];
}

clubScoped.get('/', async (req, res) => {
  const locations = await prisma.location.findMany({ where: { clubId: req.club.id } });
  res.json({ ...req.club, locations, role: req.staff.role, viaAdmin: !!req.staff.viaAdmin, checklist: await onboardingChecklist(req.club.id) });
});

const settingsSchema = z.object({
  name: z.string().trim().min(2).optional(),
  city: z.string().trim().optional(),
  sports: z.array(z.enum(ALLOWED_SPORTS)).min(1).optional(),
  returnWindowDays: z.number().int().min(0).max(365).optional(),
  taxRateBps: z.number().int().min(0).max(3000).optional(),
  shipFeeCents: z.number().int().min(0).optional(),
  addressLine: z.string().trim().max(160).nullable().optional(),
  postcode: z.string().trim().min(3).max(12).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  hours: z.string().trim().max(400).nullable().optional()
});

clubScoped.patch('/settings', roles('OWNER'), async (req, res) => {
  const data = parse(settingsSchema, req.body);
  if ((data.lat == null) !== (data.lng == null)) throw badRequest('Send both latitude and longitude.');
  if (data.lat != null && (req.club.country || 'IN') === 'IN' && !(data.lat >= 6 && data.lat <= 37.5 && data.lng >= 68 && data.lng <= 98)) throw badRequest('That position isn’t in India. Check it and try again.');
  if (data.postcode && data.postcode !== req.club.postcode && data.lat == null) {
    const geo = await geocodePostcode(req.club.country || 'IN', data.postcode);
    if (!geo) throw badRequest('We couldn’t find that pincode. Check it and try again.');
    data.lat = geo.lat; data.lng = geo.lng;
  }
  const club = await prisma.club.update({ where: { id: req.club.id }, data });
  if (data.sports) await ensureClubCategories(prisma, club.id, club.sports);
  await audit(req, { clubId: club.id, action: 'club.settings', data });
  res.json(club);
});

clubScoped.post('/locations', roles('OWNER'), async (req, res) => {
  const { name } = parse(z.object({ name: z.string().trim().min(2) }), req.body);
  res.status(201).json(await prisma.location.create({ data: { clubId: req.club.id, name } }));
});

clubScoped.post('/payments/connect', roles('OWNER'), async (req, res) => {
  const { accountId } = await payments.connect(req.club);
  const club = await prisma.club.update({ where: { id: req.club.id }, data: { stripeAccountId: accountId } });
  await audit(req, { clubId: club.id, action: 'payments.connected', target: accountId });
  res.json(club);
});

clubScoped.post('/submit', roles('OWNER'), async (req, res) => {
  const list = await onboardingChecklist(req.club.id);
  const missing = list.filter((i) => i.required && !i.done).map((i) => i.label);
  if (missing.length) throw badRequest('Finish these first: ' + missing.join(', '));
  if (req.club.status !== 'ONBOARDING') throw badRequest('This store is already ' + req.club.status.toLowerCase());
  const club = await prisma.club.update({ where: { id: req.club.id }, data: { status: 'REVIEW', reviewNote: null } });
  await audit(req, { clubId: club.id, action: 'club.submitted_for_review' });
  res.json(club);
});

clubScoped.get('/staff', roles('OWNER'), async (req, res) => {
  const staff = await prisma.clubStaff.findMany({ where: { clubId: req.club.id }, include: { user: { select: { id: true, name: true, email: true } } } });
  res.json(staff);
});

const inviteSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().email(),
  role: z.enum(['STAFF']) // front desk / manager; the owner is created with the club
});

// Invites a staff member. If they have no Armerd account yet one is created with a
// temporary password, returned once so the owner can share it (swap for an email invite link).
clubScoped.post('/staff', roles('OWNER'), async (req, res) => {
  const body = parse(inviteSchema, req.body);
  let user = await prisma.user.findUnique({ where: { email: body.email } });
  let tempPassword = null;
  if (!user) {
    tempPassword = crypto.randomBytes(5).toString('hex');
    user = await prisma.user.create({ data: { name: body.name, email: body.email, passwordHash: await bcrypt.hash(tempPassword, 10) } });
  }
  const staff = await prisma.clubStaff.create({ data: { clubId: req.club.id, userId: user.id, role: body.role } });
  await audit(req, { clubId: req.club.id, action: 'staff.invited', target: body.email, data: { role: body.role } });
  res.status(201).json({ staff, tempPassword });
});

clubScoped.delete('/staff/:staffId', roles('OWNER'), async (req, res) => {
  const s = await prisma.clubStaff.findFirst({ where: { id: req.params.staffId, clubId: req.club.id } });
  if (!s) throw badRequest('Staff member not found');
  if (s.role === 'OWNER') throw badRequest('The owner cannot be removed');
  await prisma.clubStaff.delete({ where: { id: s.id } });
  await audit(req, { clubId: req.club.id, action: 'staff.removed', target: s.userId });
  res.json({ ok: true });
});

clubScoped.get('/categories', async (req, res) => {
  await ensureClubCategories(prisma, req.club.id, req.club.sports || ALLOWED_SPORTS);
  const where = { clubId: req.club.id };
  if (req.query.sport) where.sport = String(req.query.sport);
  if (req.query.active !== 'all') where.active = true;
  const rows = await prisma.clubCategory.findMany({
    where,
    include: {
      template: true,
      _count: { select: { products: { where: { archived: false } } } }
    },
    orderBy: [{ sport: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }]
  });
  res.json(rows.map(({ _count, ...c }) => ({ ...c, productCount: _count.products })));
});

clubScoped.post('/categories', roles('OWNER', 'STAFF'), async (req, res) => {
  const b = parse(z.object({
    sport: z.enum(ALLOWED_SPORTS),
    name: z.string().trim().min(2, 'Enter a category name').max(50),
    templateId: z.string().optional().nullable(),
    sortOrder: z.number().int().min(0).max(999).default(100)
  }), req.body);
  const slug = slugifyCategory(b.name);
  const existing = await prisma.clubCategory.findFirst({
    where: { clubId: req.club.id, sport: b.sport, OR: [{ slug }, { name: { equals: b.name, mode: 'insensitive' } }] }
  });
  if (existing && existing.active) throw badRequest(`${b.name} already exists under ${b.sport}.`);
  const row = existing
    ? await prisma.clubCategory.update({ where: { id: existing.id }, data: { active: true, name: b.name, templateId: b.templateId ?? existing.templateId }, include: { template: true } })
    : await prisma.clubCategory.create({
        data: { clubId: req.club.id, sport: b.sport, slug, name: b.name, templateId: b.templateId || null, isCustom: true, sortOrder: b.sortOrder },
        include: { template: true }
      });
  if (!req.club.sports?.includes(b.sport)) {
    await prisma.club.update({ where: { id: req.club.id }, data: { sports: [...(req.club.sports || []), b.sport] } });
  }
  res.status(201).json(row);
});

clubScoped.patch('/categories/:catId', roles('OWNER', 'STAFF'), async (req, res) => {
  const b = parse(z.object({
    name: z.string().trim().min(2).max(50).optional(),
    active: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(999).optional(),
    templateId: z.string().nullable().optional()
  }), req.body);
  const existing = await prisma.clubCategory.findFirst({ where: { id: req.params.catId, clubId: req.club.id } });
  if (!existing) throw badRequest('Category not found');
  const data = { ...b, ...(b.name && { slug: slugifyCategory(b.name) }) };
  res.json(await prisma.clubCategory.update({ where: { id: existing.id }, data, include: { template: true } }));
});

clubScoped.get('/activity', roles('OWNER'), async (req, res) => {
  const logs = await prisma.auditLog.findMany({
    where: { clubId: req.club.id }, orderBy: { createdAt: 'desc' }, take: 100,
    include: { actor: { select: { name: true } } }
  });
  res.json(logs);
});
