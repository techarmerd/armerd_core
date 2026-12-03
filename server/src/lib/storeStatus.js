import { prisma } from './db.js';
import { config } from './config.js';

// Times are club-local: opening, the same-day delivery cut-off and closed days all follow the club's timezone.
export function localParts(timeZone, now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hhmm: `${parts.hour}:${parts.minute}` };
}

// UTC instants for the start and end of a club-local day ("YYYY-MM-DD").
export function dayRangeUtc(timeZone, date) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d);
  const offsetAt = (t) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t)).map((x) => [x.type, x.value]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t;
  };
  const start = guess - offsetAt(guess);
  return { start: new Date(start), end: new Date(start + 86400000) };
}

// What a player can do with this club right now. Used by the shop, the cart and checkout (which enforces it).
export async function storeStatus(club, db = prisma, now = new Date()) {
  const { date, hhmm } = localParts(club.timezone, now);
  const closed = await db.closedDay.findUnique({ where: { clubId_date: { clubId: club.id, date } } });
  const afterCutoff = !!club.deliveryCutoff && hhmm > club.deliveryCutoff;
  const accepting = !!club.onlineOrders;
  let deliveryReason = null;
  if (config.payments === 'off') deliveryReason = 'Home delivery opens soon. It needs online payment, which isn’t live yet. Choose pickup.';
  else if (!club.deliveryEnabled) deliveryReason = 'This club doesn’t offer delivery.';
  else if (closed) deliveryReason = `Closed today${closed.note ? ' (' + closed.note + ')' : ''}, so there’s no same-day delivery.`;
  else if (afterCutoff) deliveryReason = `Same-day delivery stopped at ${club.deliveryCutoff}. Choose pickup, or order tomorrow.`;
  return {
    accepting, pauseNote: club.pauseNote || null, cardPayments: config.payments !== 'off', demoPayments: config.payments === 'mock',
    pickup: accepting && !!club.pickupEnabled,
    delivery: accepting && !deliveryReason,
    deliveryReason: accepting ? deliveryReason : null,
    closedToday: !!closed, closedNote: closed?.note || null,
    minOrderCents: club.minOrderCents, deliveryCutoff: club.deliveryCutoff || null, timezone: club.timezone
  };
}
