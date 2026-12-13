import { prisma } from './db.js';
import { fxRates, toInr } from './fx.js';

// Armerd's commission on online orders. Two schedules of slabs, one for pickup orders and one for delivery
// orders. A club's slab is set by the online volume it achieved last calendar month (in INR), so the rate is
// steady all month and rewards growth the month after. A club with its own flat rate (Club.feeBps) bypasses
// the slabs. The commission is taken on goods only: the delivery fee belongs to Armerd and isn't commissioned.
export const SLAB_KEY = 'commissionSlabs';
export const DEFAULT_SLABS = {
  PICKUP: [{ fromInr: 0, bps: 500 }, { fromInr: 400000, bps: 450 }, { fromInr: 1600000, bps: 400 }],
  SHIP: [{ fromInr: 0, bps: 700 }, { fromInr: 400000, bps: 650 }, { fromInr: 1600000, bps: 600 }]
};
export const TYPES = ['PICKUP', 'SHIP'];

const normalizeRow = (s) => ({
  fromInr: Number(s.fromInr ?? (s.fromUsd != null ? Math.round(Number(s.fromUsd) * 83) : 0)),
  bps: Number(s.bps)
});

export async function getSlabs() {
  const row = await prisma.platformSetting.findUnique({ where: { key: SLAB_KEY } });
  const v = row?.value;
  return {
    PICKUP: v?.PICKUP?.length ? v.PICKUP.map(normalizeRow) : DEFAULT_SLABS.PICKUP,
    SHIP: v?.SHIP?.length ? v.SHIP.map(normalizeRow) : DEFAULT_SLABS.SHIP
  };
}

// Throws a readable message if one table of slabs isn't usable. Returns the cleaned rows.
export function checkList(list, label) {
  if (!Array.isArray(list) || list.length < 1 || list.length > 8) throw new Error(`${label}: add between 1 and 8 slabs.`);
  const rows = list.map(normalizeRow);
  rows.forEach((s, i) => {
    if (!Number.isFinite(s.fromInr) || s.fromInr < 0 || !Number.isInteger(s.fromInr)) throw new Error(`${label}: slab ${i + 1} needs a whole-rupee volume of 0 or more.`);
    if (!Number.isFinite(s.bps) || s.bps < 0 || s.bps > 3000 || !Number.isInteger(s.bps)) throw new Error(`${label}: slab ${i + 1} rate must be between 0% and 30%.`);
  });
  if (rows[0].fromInr !== 0) throw new Error(`${label}: the first slab must start at ₹0.`);
  for (let i = 1; i < rows.length; i++) if (rows[i].fromInr <= rows[i - 1].fromInr) throw new Error(`${label}: slabs must go up in volume.`);
  return rows;
}
export const checkSlabs = (input) => Object.fromEntries(TYPES.map((t) => [t, checkList(input?.[t], t === 'SHIP' ? 'Delivery' : 'Pickup')]));

const slabIndex = (slabs, volumeInr) => { let k = 0; slabs.forEach((s, i) => { if (volumeInr >= s.fromInr * 100) k = i; }); return k; };

// Online goods volume last calendar month, in INR paise.
export async function clubVolumeInr(club, fx) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const end = new Date(now.getFullYear(), now.getMonth(), 1);
  const a = await prisma.order.aggregate({ where: { clubId: club.id, channel: 'ONLINE', status: { not: 'CANCELLED' }, createdAt: { gte: start, lt: end } }, _sum: { totalCents: true, shipCents: true } });
  const goods = (a._sum.totalCents || 0) - (a._sum.shipCents || 0);
  return toInr(goods, club.currency, fx || (await fxRates()));
}

// Everything about a club's current commission, for the club's and admin's screens. Each club can have its own
// slabs for pickup and/or delivery (Club.commissionSlabs); whatever it doesn't set follows the platform slabs.
export async function commissionFor(club) {
  const [slabs, fx] = await Promise.all([getSlabs(), fxRates()]);
  const volumeInrCents = await clubVolumeInr(club, fx);
  const one = (t) => {
    const own = club.commissionSlabs?.[t]?.map(normalizeRow);
    const flat = !own?.length && club.feeBps != null ? [{ fromInr: 0, bps: club.feeBps }] : null;
    const list = own?.length ? own : flat || slabs[t], i = slabIndex(list, volumeInrCents), nxt = list[i + 1];
    return { bps: list[i].bps, tier: i + 1, tiers: list.length, custom: !!(own?.length || flat), slabs: list, next: nxt ? { fromInr: nxt.fromInr, bps: nxt.bps, moreInrCents: nxt.fromInr * 100 - volumeInrCents } : null };
  };
  const PICKUP = one('PICKUP'), SHIP = one('SHIP');
  return { volumeInrCents, flatFeeBps: club.feeBps ?? null, custom: PICKUP.custom || SHIP.custom, PICKUP, SHIP };
}

// The commission on one order's goods.
export async function platformFeeFor(goodsCents, club, fulfilment) {
  const c = await commissionFor(club);
  const bps = fulfilment === 'SHIP' ? c.SHIP.bps : c.PICKUP.bps;
  return Math.round((goodsCents * bps) / 10000);
}
