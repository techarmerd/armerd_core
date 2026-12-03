import { prisma } from './db.js';

// Current stock for a set of variants: { [variantId]: { total, byLocation: { [locationId]: qty } } }
export async function stockFor(clubId, variantIds, db = prisma) {
  const where = { clubId };
  if (variantIds) where.variantId = { in: variantIds };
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
export async function openOnlineQty(clubId, db = prisma) {
  const rows = await db.orderLine.groupBy({
    by: ['variantId'],
    where: { order: { clubId, channel: 'ONLINE', status: { in: ['NEW', 'PICKING', 'READY'] } } },
    _sum: { qty: true }
  });
  return Object.fromEntries(rows.map((r) => [r.variantId, r._sum.qty || 0]));
}

export async function defaultLocationId(clubId, db = prisma) {
  const loc = (await db.location.findFirst({ where: { clubId, isDefault: true } }))
    || (await db.location.findFirst({ where: { clubId } }));
  if (!loc) throw new Error('Club has no stock location');
  return loc.id;
}

// Picks the single club location best able to cover an order, by summed stock across the
// needed variants. Used when an order can be picked from anywhere in the club (a delivery, or a
// pickup order deliberately sourced from a back location because the front desk is short).
export async function bestLocationId(clubId, needed, db = prisma) {
  const variantIds = Object.keys(needed);
  const [locations, stock] = await Promise.all([
    db.location.findMany({ where: { clubId } }),
    stockFor(clubId, variantIds, db)
  ]);
  if (!locations.length) throw new Error('Club has no stock location');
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
