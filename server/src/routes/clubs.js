import { Router } from 'express';
import { geocodePostcode } from '../lib/geo.js';
import { config } from '../lib/config.js';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, badRequest } from '../lib/http.js';
import { requireAuth, roles, venueOverrides } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { payments } from '../lib/payments.js';
import { getClubModules, requireModule } from '../lib/features.js';
import { ALLOWED_SPORTS, ensureClubCategories, isClubCategoriesEnsured, clearClubCategoryCache, slugifyCategory } from '../lib/taxonomy.js';
import { TIMEZONE, DELIVERY_FEE, ensureStringingService } from '../lib/clubBootstrap.js';
import { saveClubUpiQr, deleteClubUpiQr, saveVenueUpiQr, deleteVenueUpiQr, removeFile } from '../lib/storage.js';
import { encrypt, decrypt } from '../lib/secrets.js';

// ---- Routes that do not need an existing club ----
export const clubsPublic = Router();

const createSchema = z.object({
  name: z.string().trim().min(2, 'Enter the club name'),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{3,40}$/, 'Store link can use lowercase letters, numbers and dashes'),
  city: z.string().trim().optional(),
  country: z.string().trim().toUpperCase().length(2, 'Choose the club’s country').default('IN'),
  postcode: z.string().trim().min(3, 'Enter the club’s pincode or postcode').max(12),
  sports: z.array(z.enum(ALLOWED_SPORTS)).min(1, 'Pick at least one sport')
});

clubsPublic.get('/markets', async (_req, res) => {
  res.json(await prisma.market.findMany({ where: { enabled: true }, orderBy: { name: 'asc' }, select: { code: true, name: true, currency: true } }));
});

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
    await tx.clubStaff.create({ data: { clubId: c.id, userId: req.user.id, role: 'OWNER' } });
    await ensureClubCategories(tx, c.id, body.sports);
    await ensureStringingService(tx, c.id, market.currency);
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

export async function onboardingChecklist(clubId, existingClub = null, opts = {}) {
  const mods = await getClubModules();
  const [club, products, venues, members] = await Promise.all([
    existingClub ? Promise.resolve(existingClub) : prisma.club.findUnique({ where: { id: clubId } }),
    prisma.product.count({ where: { clubId, archived: false, NOT: { category: 'Service' } } }),
    opts.venueCount != null ? Promise.resolve(opts.venueCount) : prisma.venue.count({ where: { clubId } }),
    mods.members ? prisma.membership.count({ where: { clubId, isMember: true } }) : Promise.resolve(0)
  ]);
  return [
    { key: 'details', label: 'Club details', done: true, required: true },
    { key: 'sports', label: mods.locations ? 'Sports & locations' : 'Sports', done: club.sports.length > 0, required: true },
    { key: 'location', label: 'Club location (pincode)', done: club.lat != null && !!club.postcode, required: true, detail: club.lat != null ? club.postcode : 'Set venue coordinates under Team & settings' },
    // Online payments aren't live yet, so there's nothing to connect; this becomes required when they are.
    { key: 'payments', label: 'Payments & payouts', done: !!club.stripeAccountId, required: config.payments !== 'off', detail: config.payments === 'off' ? 'Not needed until online payments open' : undefined },
    { key: 'inventory', label: 'Import inventory', done: products > 0, required: true, detail: products + ' products' },
    { key: 'staff', label: 'Add venues', done: venues > 0, required: false, detail: `${venues} ${venues === 1 ? 'venue' : 'venues'}` },
    ...(mods.members ? [{ key: 'members', label: 'Import members', done: members > 0, required: false, detail: members + ' members' }] : [])
  ];
}

clubScoped.get('/', async (req, res) => {
  const owner = req.staff?.role === 'OWNER';
  const staffLocId = !owner && req.venue?.locationId ? req.venue.locationId : null;
  const venueRowsPromise = prisma.venue.findMany({ where: { clubId: req.club.id }, select: { locationId: true } });
  const [locations, venueRows, checklist] = await Promise.all([
    prisma.location.findMany({ where: { clubId: req.club.id }, orderBy: [{ isDefault: 'desc' }, { name: 'asc' }] }),
    venueRowsPromise,
    owner ? venueRowsPromise.then((vr) => onboardingChecklist(req.club.id, req.club, { venueCount: vr.length })) : Promise.resolve([])
  ]);
  const venueLocIds = new Set(venueRows.map((v) => v.locationId).filter(Boolean));
  const visibleLocations = staffLocId
    ? locations.filter((l) => l.id === staffLocId)
    : locations.filter((l) => venueLocIds.has(l.id));
  const effective = !owner && req.venue ? venueOverrides(req.club, req.venue) : req.club;
  res.json({
    ...effective,
    clubName: req.club.name,
    locations: visibleLocations,
    role: req.staff.role,
    viaAdmin: !!req.staff.viaAdmin,
    myVenue: req.venue ? { ...venueOverrides(req.club, req.venue), ...req.venue, resolved: venueOverrides(req.club, req.venue) } : null,
    checklist
  });
});

const settingsFields = {
  name: z.string().trim().min(2).optional(),
  city: z.string().trim().nullable().optional(),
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
};
const settingsSchema = z.object(settingsFields);

async function resolveSettingsGeo(data, current, country) {
  if ((data.lat == null) !== (data.lng == null)) throw badRequest('Send both latitude and longitude.');
  if (data.lat != null && (country || 'IN') === 'IN' && !(data.lat >= 6 && data.lat <= 37.5 && data.lng >= 68 && data.lng <= 98)) {
    throw badRequest('That position isn’t in India. Check it and try again.');
  }
  if (data.postcode && data.postcode !== current.postcode && data.lat == null) {
    const geo = await geocodePostcode(country || 'IN', data.postcode);
    if (!geo) throw badRequest('We couldn’t find that pincode. Check it and try again.');
    data.lat = geo.lat; data.lng = geo.lng;
  }
}

clubScoped.patch('/settings', roles('OWNER'), async (req, res) => {
  const data = parse(settingsSchema, req.body);
  await resolveSettingsGeo(data, req.club, req.club.country);
  const club = await prisma.club.update({ where: { id: req.club.id }, data });
  if (data.sports) {
    clearClubCategoryCache(club.id);
    await ensureClubCategories(prisma, club.id, club.sports);
  }
  await audit(req, { clubId: club.id, action: 'club.settings', data });
  res.json(club);
});

clubScoped.post('/upi-qr', roles('OWNER'), async (req, res) => {
  const { dataUrl } = parse(z.object({ dataUrl: z.string().max(6_000_000) }), req.body);
  const updated = await saveClubUpiQr(req.club, dataUrl);
  await audit(req, { clubId: req.club.id, action: 'club.upi_qr_updated' });
  res.json({ upiQrUrl: updated.upiQrUrl });
});

clubScoped.delete('/upi-qr', roles('OWNER'), async (req, res) => {
  await deleteClubUpiQr(req.club);
  await audit(req, { clubId: req.club.id, action: 'club.upi_qr_removed' });
  res.json({ ok: true });
});

clubScoped.post('/locations', requireModule('locations'), roles('OWNER'), async (req, res) => {
  const body = parse(z.object({
    name: z.string().trim().min(2).optional(),
    names: z.array(z.string().trim().min(2)).min(1).optional()
  }).refine((b) => b.name || b.names?.length, 'Enter a location name'), req.body);
  const rawNames = body.names?.length ? body.names : [body.name];
  const seen = new Set();
  const unique = rawNames.filter((n) => {
    const k = n.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const existing = await prisma.location.findMany({ where: { clubId: req.club.id } });
  const have = new Set(existing.map((l) => l.name.toLowerCase()));
  const fresh = unique.filter((n) => !have.has(n.toLowerCase()));
  if (!fresh.length) throw badRequest('That location already exists');
  const needsDefault = existing.length === 0;
  const created = [];
  for (let i = 0; i < fresh.length; i++) {
    created.push(await prisma.location.create({
      data: { clubId: req.club.id, name: fresh[i], isDefault: needsDefault && i === 0 }
    }));
  }
  await audit(req, { clubId: req.club.id, action: 'location.created', target: fresh.join(', ') });
  res.status(201).json(body.names ? { created } : created[0]);
});

clubScoped.patch('/locations/:locationId/default', requireModule('locations'), roles('OWNER'), async (req, res) => {
  const loc = await prisma.location.findFirst({ where: { id: req.params.locationId, clubId: req.club.id } });
  if (!loc) throw badRequest('Location not found');
  await prisma.$transaction([
    prisma.location.updateMany({ where: { clubId: req.club.id }, data: { isDefault: false } }),
    prisma.location.update({ where: { id: loc.id }, data: { isDefault: true } })
  ]);
  await audit(req, { clubId: req.club.id, action: 'location.default', target: loc.name });
  res.json({ ok: true });
});

clubScoped.delete('/locations/:locationId', requireModule('locations'), roles('OWNER'), async (req, res) => {
  const loc = await prisma.location.findFirst({ where: { id: req.params.locationId, clubId: req.club.id } });
  if (!loc) throw badRequest('Location not found');
  if (loc.isDefault) throw badRequest('Cannot remove the default location');
  const [moves, linkedVenues] = await Promise.all([
    prisma.stockMovement.count({ where: { locationId: loc.id } }),
    prisma.venue.count({ where: { locationId: loc.id } })
  ]);
  if (moves > 0) throw badRequest('This location has stock history and cannot be removed');
  if (linkedVenues > 0) throw badRequest('This location is linked to a venue. Remove the venue under Venue details instead.');
  await prisma.location.delete({ where: { id: loc.id } });
  await audit(req, { clubId: req.club.id, action: 'location.deleted', target: loc.name });
  res.json({ ok: true });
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
  let user = await prisma.user.findUnique({ where: { email: body.email }, include: { rider: { select: { id: true } } } });
  if (user?.isAdmin) throw badRequest('That email belongs to an Armerd team account.');
  if (user?.rider) throw badRequest('That email belongs to a delivery partner account. Use a different email.');
  if (user && (await prisma.clubStaff.findUnique({ where: { clubId_userId: { clubId: req.club.id, userId: user.id } } }))) {
    throw badRequest('That person is already on your team.');
  }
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

function presentVenue(v) {
  let password = null;
  try { password = v.passwordEnc ? decrypt(v.passwordEnc) : null; } catch { password = null; }
  return {
    id: v.id,
    clubId: v.clubId,
    name: v.name,
    location: v.location,
    city: v.city,
    postcode: v.postcode,
    lat: v.lat,
    lng: v.lng,
    addressLine: v.addressLine,
    phone: v.phone,
    hours: v.hours,
    taxRateBps: v.taxRateBps,
    returnWindowDays: v.returnWindowDays,
    shipFeeCents: v.shipFeeCents,
    sports: v.sports || [],
    upiQrUrl: v.upiQrUrl,
    loginEmail: v.loginEmail,
    password,
    userId: v.userId,
    locationId: v.locationId,
    createdAt: v.createdAt
  };
}

const venueCreateSchema = z.object({
  name: z.string().trim().min(2, 'Enter a venue name').max(80),
  location: z.string().trim().min(2, 'Enter the venue location').max(160),
  email: z.string().trim().toLowerCase().email('Enter a valid login email')
});

const venueUpdateSchema = z.object({
  name: z.string().trim().min(2, 'Enter a venue name').max(80).optional(),
  location: z.string().trim().min(2, 'Enter the venue location').max(160).optional()
}).refine((b) => b.name || b.location, 'Enter a venue name or location to save');

clubScoped.get('/venues', roles('OWNER'), async (req, res) => {
  const venues = await prisma.venue.findMany({
    where: { clubId: req.club.id },
    orderBy: { createdAt: 'asc' }
  });
  res.json(venues.map(presentVenue));
});

clubScoped.post('/venues', roles('OWNER'), async (req, res) => {
  const body = parse(venueCreateSchema, req.body);
  const existing = await prisma.user.findUnique({
    where: { email: body.email },
    include: { rider: { select: { id: true } } }
  });
  if (existing?.isAdmin) throw badRequest('That email belongs to an Armerd team account.');
  if (existing?.rider) throw badRequest('That email belongs to a delivery partner account. Use a different email.');
  if (existing) throw badRequest('An account with this email already exists. Use a unique email for this venue.');

  const password = crypto.randomBytes(5).toString('hex');
  const [passwordHash, passwordEnc] = [await bcrypt.hash(password, 10), encrypt(password)];

  const venue = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: body.name, email: body.email, passwordHash }
    });
    await tx.clubStaff.create({
      data: { clubId: req.club.id, userId: user.id, role: 'STAFF' }
    });
    let stockLoc = await tx.location.findFirst({
      where: { clubId: req.club.id, name: { equals: body.name, mode: 'insensitive' } }
    });
    if (!stockLoc) {
      const countLoc = await tx.location.count({ where: { clubId: req.club.id } });
      stockLoc = await tx.location.create({
        data: { clubId: req.club.id, name: body.name, isDefault: countLoc === 0 }
      });
    }
    return tx.venue.create({
      data: {
        clubId: req.club.id,
        name: body.name,
        location: body.location,
        loginEmail: body.email,
        passwordEnc,
        userId: user.id,
        locationId: stockLoc.id
      }
    });
  });

  await audit(req, {
    clubId: req.club.id,
    action: 'venue.created',
    target: `${venue.name} (${venue.loginEmail})`,
    data: { location: venue.location }
  });
  res.status(201).json(presentVenue(venue));
});

clubScoped.patch('/venues/:venueId', roles('OWNER'), async (req, res) => {
  const body = parse(venueUpdateSchema, req.body);
  const existing = await prisma.venue.findFirst({ where: { id: req.params.venueId, clubId: req.club.id } });
  if (!existing) throw badRequest('Venue not found');

  const updated = await prisma.$transaction(async (tx) => {
    const v = await tx.venue.update({
      where: { id: existing.id },
      data: {
        ...(body.name && { name: body.name }),
        ...(body.location && { location: body.location })
      }
    });
    if (body.name && body.name !== existing.name) {
      await tx.user.update({ where: { id: existing.userId }, data: { name: body.name } });
      if (existing.locationId) {
        const clash = await tx.location.findFirst({
          where: { clubId: req.club.id, id: { not: existing.locationId }, name: { equals: body.name, mode: 'insensitive' } }
        });
        if (!clash) await tx.location.update({ where: { id: existing.locationId }, data: { name: body.name } });
      }
    }
    return v;
  });

  await audit(req, { clubId: req.club.id, action: 'venue.updated', target: updated.name, data: body });
  res.json(presentVenue(updated));
});

const venueSettingsSchema = z.object({
  ...settingsFields,
  location: z.string().trim().min(2).max(160).optional()
});

clubScoped.patch('/venues/:venueId/settings', roles('OWNER'), async (req, res) => {
  const data = parse(venueSettingsSchema, req.body);
  const existing = await prisma.venue.findFirst({ where: { id: req.params.venueId, clubId: req.club.id } });
  if (!existing) throw badRequest('Venue not found');
  await resolveSettingsGeo(data, existing, req.club.country);

  const updated = await prisma.$transaction(async (tx) => {
    const v = await tx.venue.update({ where: { id: existing.id }, data });
    if (data.name && data.name !== existing.name) {
      await tx.user.update({ where: { id: existing.userId }, data: { name: data.name } });
      if (existing.locationId) {
        const clash = await tx.location.findFirst({
          where: { clubId: req.club.id, id: { not: existing.locationId }, name: { equals: data.name, mode: 'insensitive' } }
        });
        if (!clash) await tx.location.update({ where: { id: existing.locationId }, data: { name: data.name } });
      }
    }
    if (data.sports) await ensureClubCategories(tx, req.club.id, data.sports);
    if (req.club.lat == null && v.lat != null && v.lng != null) {
      await tx.club.update({
        where: { id: req.club.id },
        data: { lat: v.lat, lng: v.lng, ...(v.postcode && !req.club.postcode && { postcode: v.postcode }) }
      });
    }
    return v;
  });

  await audit(req, { clubId: req.club.id, action: 'venue.settings', target: updated.name, data });
  res.json(presentVenue(updated));
});

clubScoped.post('/venues/:venueId/upi-qr', roles('OWNER'), async (req, res) => {
  const existing = await prisma.venue.findFirst({ where: { id: req.params.venueId, clubId: req.club.id } });
  if (!existing) throw badRequest('Venue not found');
  const { dataUrl } = parse(z.object({ dataUrl: z.string().max(6_000_000) }), req.body);
  const updated = await saveVenueUpiQr(existing, dataUrl);
  await audit(req, { clubId: req.club.id, action: 'venue.upi_qr_updated', target: existing.name });
  res.json({ upiQrUrl: updated.upiQrUrl });
});

clubScoped.delete('/venues/:venueId/upi-qr', roles('OWNER'), async (req, res) => {
  const existing = await prisma.venue.findFirst({ where: { id: req.params.venueId, clubId: req.club.id } });
  if (!existing) throw badRequest('Venue not found');
  await deleteVenueUpiQr(existing);
  await audit(req, { clubId: req.club.id, action: 'venue.upi_qr_removed', target: existing.name });
  res.json({ ok: true });
});

clubScoped.post('/venues/:venueId/regenerate-password', roles('OWNER'), async (req, res) => {
  const existing = await prisma.venue.findFirst({ where: { id: req.params.venueId, clubId: req.club.id } });
  if (!existing) throw badRequest('Venue not found');

  const password = crypto.randomBytes(5).toString('hex');
  const [passwordHash, passwordEnc] = [await bcrypt.hash(password, 10), encrypt(password)];

  const updated = await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: existing.userId },
      data: { passwordHash, tokenVersion: { increment: 1 } }
    });
    return tx.venue.update({
      where: { id: existing.id },
      data: { passwordEnc }
    });
  });

  await audit(req, { clubId: req.club.id, action: 'venue.password_regenerated', target: `${updated.name} (${updated.loginEmail})` });
  res.json(presentVenue(updated));
});

clubScoped.delete('/venues/:venueId', roles('OWNER'), async (req, res) => {
  const existing = await prisma.venue.findFirst({
    where: { id: req.params.venueId, clubId: req.club.id },
    include: { stockLocation: true }
  });
  if (!existing) throw badRequest('Venue not found');

  await prisma.$transaction(async (tx) => {
    await tx.venue.delete({ where: { id: existing.id } });
    await tx.clubStaff.deleteMany({ where: { clubId: req.club.id, userId: existing.userId, role: 'STAFF' } });

    if (existing.locationId && existing.stockLocation && !existing.stockLocation.isDefault) {
      const [moves, otherVenues] = await Promise.all([
        tx.stockMovement.count({ where: { locationId: existing.locationId } }),
        tx.venue.count({ where: { locationId: existing.locationId } })
      ]);
      if (moves === 0 && otherVenues === 0) {
        await tx.location.delete({ where: { id: existing.locationId } });
      }
    }

    const u = await tx.user.findUnique({
      where: { id: existing.userId },
      select: {
        id: true, isAdmin: true, rider: { select: { id: true } },
        _count: { select: { addresses: true, notifications: true, staff: true, venues: true, memberships: true, orders: true } }
      }
    });
    if (u && !u.isAdmin && !u.rider) {
      const refs = u._count.addresses + u._count.notifications + u._count.staff + u._count.venues + u._count.memberships + u._count.orders
        + (await tx.auditLog.count({ where: { actorId: u.id, OR: [{ clubId: null }, { clubId: { not: req.club.id } }] } }));
      if (refs === 0) {
        await tx.auditLog.updateMany({ where: { actorId: u.id, clubId: req.club.id }, data: { actorId: null } });
        await tx.user.delete({ where: { id: u.id } });
      }
    }
  });

  await audit(req, { clubId: req.club.id, action: 'venue.deleted', target: `${existing.name} (${existing.loginEmail})` });
  if (existing.upiQrUrl) await removeFile(existing.upiQrUrl);
  res.json({ ok: true });
});

clubScoped.get('/categories', async (req, res) => {
  const sports = req.club.sports || ALLOWED_SPORTS;
  if (!isClubCategoriesEnsured(req.club.id, sports)) {
    await ensureClubCategories(prisma, req.club.id, sports);
  }
  const where = { clubId: req.club.id };
  if (req.query.sport) where.sport = String(req.query.sport);
  if (req.query.active !== 'all') where.active = true;
  let [rows, counts] = await Promise.all([
    prisma.clubCategory.findMany({
      where,
      include: { template: true },
      orderBy: [{ sport: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }]
    }),
    prisma.product.groupBy({
      by: ['clubCategoryId'],
      where: { clubId: req.club.id, archived: false, clubCategoryId: { not: null } },
      _count: { _all: true }
    })
  ]);
  if (rows.length === 0 && !req.query.sport) {
    await ensureClubCategories(prisma, req.club.id, sports);
    rows = await prisma.clubCategory.findMany({
      where,
      include: { template: true },
      orderBy: [{ sport: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }]
    });
  }
  const countByCat = Object.fromEntries(counts.map((c) => [c.clubCategoryId, c._count._all]));
  res.json(rows.map((c) => ({ ...c, productCount: countByCat[c.id] || 0 })));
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
