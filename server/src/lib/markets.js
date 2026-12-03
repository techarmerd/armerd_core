import { prisma } from './db.js';

// Countries an admin has switched off under Markets: their clubs don't appear or take orders.
let cache = { at: 0, set: new Set() };
export async function disabledCountries() {
  if (Date.now() - cache.at > 10000) {
    cache = { at: Date.now(), set: new Set((await prisma.market.findMany({ where: { enabled: false }, select: { code: true } })).map((m) => m.code)) };
  }
  return cache.set;
}
