import { prisma } from './db.js';

// What Armerd owes a club for a period. Only online CARD orders count: they're paid through the
// platform. Pickup-and-pay-at-desk and member-account orders are settled by the club itself.
//   gross   = value of those orders (cancelled orders are fully refunded, so they drop out)
//   refunds = money returned on them since (returns, partial refunds)
//   fee     = Armerd's platform fee on them
//   net     = gross - refunds - fee
export async function computePeriod(clubId, start, end, db = prisma) {
  const [orders, priorPayouts, postPayout, lateReturns, lateCancels, lostDisputes] = await Promise.all([
    db.order.findMany({
      where: {
        clubId, channel: 'ONLINE', paymentMethod: 'CARD', createdAt: { gte: start, lt: end },
        OR: [{ status: { not: 'CANCELLED' } }, { updatedAt: { gte: end } }]
      },
      select: { id: true, totalCents: true, shipCents: true, refundedCents: true, feeCents: true, status: true, updatedAt: true }
    }),
    db.payout.findMany({ where: { clubId, periodEnd: { lte: start } }, select: { periodStart: true, periodEnd: true } }),
    db.payout.findFirst({ where: { clubId, periodStart: { gte: end } }, select: { id: true } }),
    db.returnRequest.findMany({
      where: { clubId, status: 'APPROVED', resolution: 'REFUND', decidedAt: { gte: start, lt: end }, order: { clubId, channel: 'ONLINE', paymentMethod: 'CARD', createdAt: { lt: start } } },
      select: { refundCents: true, order: { select: { createdAt: true } } }
    }),
    db.order.findMany({
      where: { clubId, channel: 'ONLINE', paymentMethod: 'CARD', status: 'CANCELLED', createdAt: { lt: start }, updatedAt: { gte: start, lt: end }, refundedCents: { gt: 0 } },
      select: { totalCents: true, shipCents: true, feeCents: true, createdAt: true }
    }),
    db.dispute.findMany({ where: { clubId, status: 'LOST', resolvedAt: { gte: start, lt: end } }, select: { amountCents: true } })
  ]);
  const coveredPrior = (dt) => priorPayouts.some((p) => p.periodStart <= dt && p.periodEnd > dt);
  // Orders cancelled in a later period without a payout covering [start, end) are excluded here unless later payout adjusts them
  const liveOrders = orders.filter((o) => o.status !== 'CANCELLED' || postPayout);
  const grossCents = liveOrders.reduce((s, o) => s + o.totalCents - o.shipCents, 0);
  let refundCents = liveOrders.reduce((s, o) => s + (o.status === 'CANCELLED' ? 0 : o.refundedCents), 0);
  if (postPayout) {
    // If later payouts already deducted returns decided after `end`, don't double-count in this earlier window
    const afterReturns = await db.returnRequest.aggregate({
      where: { clubId, status: 'APPROVED', resolution: 'REFUND', decidedAt: { gte: end }, orderId: { in: liveOrders.map((o) => o.id) } },
      _sum: { refundCents: true }
    });
    refundCents = Math.max(0, refundCents - (afterReturns._sum.refundCents || 0));
  }
  const lateReturnRefunds = lateReturns.filter((r) => coveredPrior(r.order.createdAt)).reduce((s, r) => s + r.refundCents, 0);
  const lateCancelClawback = lateCancels.filter((o) => coveredPrior(o.createdAt)).reduce((s, o) => s + Math.max(0, o.totalCents - o.shipCents - o.feeCents), 0);
  const disputeLosses = lostDisputes.reduce((s, d) => s + d.amountCents, 0);
  refundCents += lateReturnRefunds + lateCancelClawback + disputeLosses;
  const feeCents = liveOrders.reduce((s, o) => s + o.feeCents, 0);
  const hasActivity = liveOrders.length > 0 || lateReturnRefunds > 0 || lateCancelClawback > 0 || disputeLosses > 0;
  return {
    orders: liveOrders.length, grossCents, refundCents, feeCents,
    netCents: grossCents - refundCents - feeCents,
    hasActivity
  };
}

export const monthStart = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);

// ---- Weekly payout periods (Monday to Sunday, server local time) ----------------------------------------------
export function weekStart(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
// ISO week string like 2026-W47 -> the Monday it starts on.
export function parseWeek(s) {
  const m = /^(\d{4})-W(\d{2})$/.exec(String(s || ''));
  if (!m) return null;
  const jan4 = new Date(Number(m[1]), 0, 4);
  const start = weekStart(jan4);
  start.setDate(start.getDate() + (Number(m[2]) - 1) * 7);
  return start;
}
export function weekLabel(start) {
  const t = new Date(Date.UTC(start.getFullYear(), start.getMonth(), start.getDate() + 3)); // the Thursday decides the ISO year
  const jan4 = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
  const w1 = new Date(jan4); w1.setUTCDate(jan4.getUTCDate() - ((jan4.getUTCDay() + 6) % 7));
  const n = Math.round((t - w1) / (7 * 86400000)) + 1;
  return `${t.getUTCFullYear()}-W${String(n).padStart(2, '0')}`;
}

// ---- Orders with the commission made on each -----------------------------------------------------------------------
// Commission is charged on online orders' goods (not the delivery fee) and is fixed when the order is placed.
// Only online card orders are paid through Armerd, so only those have a "net to club" in a payout.
export function commissionRow(o) {
  const goodsCents = o.totalCents - o.shipCents;
  const inPayout = o.channel === 'ONLINE' && o.paymentMethod === 'CARD' && o.status !== 'CANCELLED';
  const failedDelivery = o.delivery?.status === 'FAILED';
  return {
    id: o.id, seq: o.seq, createdAt: o.createdAt, customerName: o.customerName, channel: o.channel, fulfilment: o.fulfilment,
    status: o.status, deliveryStatus: o.delivery?.status || null, failedDelivery, paymentMethod: o.paymentMethod,
    totalCents: o.totalCents, shipCents: o.shipCents, goodsCents, refundedCents: o.refundedCents,
    feeCents: o.feeCents, feeBps: goodsCents > 0 && o.feeCents > 0 ? Math.round((o.feeCents * 10000) / goodsCents) : 0,
    inPayout, netCents: inPayout ? goodsCents - o.refundedCents - o.feeCents : null
  };
}

const GROUPS = {
  executed: { status: 'COMPLETED' },
  open: { status: { in: ['NEW', 'PICKING', 'READY', 'SHIPPED'] } },
  cancelled: { status: 'CANCELLED' },
  failed: { status: 'SHIPPED', delivery: { status: 'FAILED' } }
};

// A club's online orders, filtered, with totals over everything that matches (the list itself is capped).
export async function clubOrderRows(clubId, q = {}, db = prisma) {
  const where = { clubId, channel: 'ONLINE', ...(GROUPS[q.group] || {}) };
  if (q.fulfilment === 'PICKUP' || q.fulfilment === 'SHIP') where.fulfilment = q.fulfilment;
  if (q.from || q.to) where.createdAt = { ...(q.from && { gte: new Date(q.from) }), ...(q.to && { lt: new Date(q.to) }) };
  const [orders, all] = await Promise.all([
    db.order.findMany({ where, orderBy: { createdAt: 'desc' }, take: q.limit || 300, include: { delivery: { select: { status: true } } } }),
    db.order.findMany({ where, select: { totalCents: true, shipCents: true, refundedCents: true, feeCents: true, channel: true, paymentMethod: true, status: true, seq: true, id: true, createdAt: true, customerName: true, fulfilment: true } })
  ]);
  const rows = orders.map(commissionRow);
  const sums = all.map(commissionRow);
  const sum = (f) => sums.reduce((s, r) => s + (r[f] || 0), 0);
  return { rows, summary: { orders: all.length, goodsCents: sum('goodsCents'), commissionCents: sum('feeCents'), refundedCents: sum('refundedCents'), netCents: sum('netCents'), capped: all.length > rows.length } };
}

// Create one club's payout for a period (skips a period that already has one or has no online card sales).
export async function makePayout(clubId, start, end, db = prisma) {
  const club = await db.club.findUnique({ where: { id: clubId } });
  if (!club) return null;
  if (await db.payout.findFirst({ where: { clubId, periodStart: start, periodEnd: end } })) return null;
  const p = await computePeriod(clubId, start, end, db);
  if (!p.orders && !p.hasActivity) return null;
  return db.payout.create({ data: { clubId, periodStart: start, periodEnd: end, currency: club.currency, grossCents: p.grossCents, refundCents: p.refundCents, feeCents: p.feeCents, netCents: p.netCents, status: club.payoutsHeld ? 'HELD' : 'PENDING' } });
}
