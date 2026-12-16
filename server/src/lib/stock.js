import { prisma } from './db.js';
import { badRequest, forbidden } from './http.js';
import { getClubModules } from './features.js';

export async function venueLocationIds(clubId, db = prisma) {
  const rows = await db.venue.findMany({
    where: { clubId, locationId: { not: null } },
    select: { locationId: true },
    orderBy: { createdAt: 'asc' }
  });
  return [...new Set(rows.map((r) => r.locationId).filter(Boolean))];
}

// Current stock for a set of variants: { [variantId]: { total, byLocation: { [locationId]: qty } } }
export async function stockFor(clubId, variantIds, db = prisma, locationId = null) {
  const where = { clubId };
  if (variantIds) where.variantId = { in: variantIds };
  if (Array.isArray(locationId)) where.locationId = { in: locationId.map(String) };
  else if (locationId) where.locationId = String(locationId);
  const rows = await db.stockMovement.groupBy({ by: ['variantId', 'locationId'], where, _sum: { qty: true } });
  const out = {};
  for (const r of rows) {
    const s = (out[r.variantId] ||= { total: 0, byLocation: {} });
    s.byLocation[r.locationId] = r._sum.qty || 0;
    s.total += r._sum.qty || 0;
  }
  return out;
}

// Quantity sitting in open online orders (already deducted, waiting for pickup or shipping).
export async function openOnlineQty(clubId, db = prisma, locationId = null) {
  const rows = await db.orderLine.groupBy({
    by: ['variantId'],
    where: {
      order: {
        clubId,
        channel: 'ONLINE',
        status: { in: ['NEW', 'PICKING', 'READY'] },
        ...(Array.isArray(locationId)
          ? { locationId: { in: locationId.map(String) } }
          : locationId
            ? { locationId: String(locationId) }
            : {})
      }
    },
    _sum: { qty: true }
  });
  return Object.fromEntries(rows.map((r) => [r.variantId, r._sum.qty || 0]));
}

export async function defaultLocationId(clubId, db = prisma) {
  const loc = (await db.location.findFirst({ where: { clubId, venues: { some: {} } }, orderBy: [{ isDefault: 'desc' }, { name: 'asc' }] }))
    || (await db.location.findFirst({ where: { clubId, isDefault: true } }))
    || (await db.location.findFirst({ where: { clubId } }));
  if (!loc) throw badRequest('Add a venue under Team & settings before adding stock or making sales.');
  return loc.id;
}

/** Validates an explicit club locationId belongs to this club, or returns the default/staff-locked location. */
export async function requireClubLocation(clubId, locationId, db = prisma, lockedLocationId = null) {
  if (lockedLocationId) {
    if (locationId && String(locationId) !== String(lockedLocationId)) {
      throw forbidden('You can only update inventory for your assigned venue.');
    }
    return String(lockedLocationId);
  }
  const defId = await defaultLocationId(clubId, db);
  if (!locationId) return defId;
  const [mods, venueCount] = await Promise.all([
    getClubModules(),
    db.venue.count({ where: { clubId } })
  ]);
  if (!mods.locations && venueCount === 0) {
    if (String(locationId) !== defId) throw forbidden('Multi-location stock is currently locked.');
    return defId;
  }
  const loc = await db.location.findFirst({ where: { id: String(locationId), clubId } });
  if (!loc) throw badRequest('Location not found for this club');
  return loc.id;
}

// Picks the single club location best able to cover an order, by summed stock across the
// needed variants. Used when an order can be picked from anywhere in the club (a delivery, or a
// pickup order deliberately sourced from a back location because the front desk is short).
export async function bestLocationId(clubId, needed, db = prisma) {
  const variantIds = Object.keys(needed);
  const allLocations = await db.location.findMany({ where: { clubId }, include: { _count: { select: { venues: true } } } });
  const venueLocations = allLocations.filter((l) => l._count.venues > 0);
  const locations = venueLocations.length ? venueLocations : allLocations;
  if (!locations.length) throw badRequest('Add a venue under Team & settings before fulfilling orders.');
  const stock = await stockFor(clubId, variantIds, db);
  let best = locations[0];
  let bestScore = -Infinity;
  for (const loc of locations) {
    const score = variantIds.reduce((s, id) => s + Math.min(stock[id]?.byLocation?.[loc.id] ?? 0, needed[id]), 0);
    if (score > bestScore) { bestScore = score; best = loc; }
  }
  return best.id;
}

export function move(db, { clubId, variantId, locationId, qty, reason, ref = null, note = null, userId = null }) {
  return db.stockMovement.create({ data: { clubId, variantId, locationId, qty, reason, ref, note, userId } });
}

export const withStock = (variant, stock) => ({
  ...variant,
  stock: stock[variant.id]?.total ?? 0,
  stockByLocation: stock[variant.id]?.byLocation ?? {}
});
