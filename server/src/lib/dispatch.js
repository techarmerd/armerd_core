import crypto from 'node:crypto';
import { prisma } from './db.js';
import { milesBetween, toUnit } from './geo.js';
import { getSettings } from './settings.js';
import { notifyUser } from './notifyUser.js';
import { orderNo } from './money.js';

// Armerd runs delivery. Packed orders become Deliveries; nearby ones are grouped into one rider trip
// (a DeliveryBatch) when sharing the trip clearly beats separate trips.
//
//  - Route: the exact shortest order of stops (a club's pickups before its drops), searched fully
//    because a batch is small (at most 4 orders = 8 stops by default).
//  - A candidate order joins a batch only if the extra miles it adds are at most
//    (1 - minimum saving %) of what its own trip would cost, and the trip stays within the caps below.
//  - Roads are longer than straight lines, so straight-line miles are scaled by ROAD_FACTOR.

export const ROAD_FACTOR = 1.3;
const MPH = 14;          // average courier speed in the city
const STOP_MIN = 4;      // minutes spent at each stop

const road = (a, b) => (a && b && a.lat != null && b.lat != null ? (milesBetween(a.lat, a.lng, b.lat, b.lng) || 0) * ROAD_FACTOR : 0);
const r1 = (n) => Math.round(n * 10) / 10;

export const newPin = (digits) => String(crypto.randomInt(10 ** (digits - 1), 10 ** digits));

// ---- routing -----------------------------------------------------------------------------------------

// stops: [{ type:'PICKUP'|'DROP', deliveryId, lat, lng }]. Returns the cheapest ordering with every
// delivery's pickup before its drop. A drop only exists for the delivery in the stop list; if a delivery
// has only a DROP stop (already picked up) there's no precedence to keep.
export function bestRoute(stops) {
  if (stops.length <= 1) return { order: stops.slice(), miles: 0 };
  const n = stops.length;
  const pickupIdx = new Map(); // deliveryId -> index of its pickup stop
  stops.forEach((s, i) => { if (s.type === 'PICKUP') pickupIdx.set(s.deliveryId, i); });
  const d = stops.map((a) => stops.map((b) => road(a, b)));
  let best = Infinity, bestOrder = null;
  const used = new Array(n).fill(false);
  const path = [];
  const go = (miles) => {
    if (miles >= best) return;
    if (path.length === n) { best = miles; bestOrder = path.slice(); return; }
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      const s = stops[i];
      if (s.type === 'DROP') {
        const p = pickupIdx.get(s.deliveryId);
        if (p != null && !used[p]) continue;
      }
      used[i] = true; path.push(i);
      go(miles + (path.length > 1 ? d[path[path.length - 2]][i] : 0));
      path.pop(); used[i] = false;
    }
  };
  go(0);
  return { order: bestOrder.map((i) => stops[i]), miles: best };
}

const pickupOf = (d) => ({ lat: d.pickupLat, lng: d.pickupLng });
const dropOf = (d) => ({ lat: d.dropLat, lng: d.dropLng });
export const soloMilesOf = (d) => road(pickupOf(d), dropOf(d));

// The stops still to do for a set of deliveries: a pickup until it's picked up, a drop until it's delivered.
export function stopsFor(deliveries) {
  const stops = [];
  for (const d of deliveries) {
    if (['READY', 'ASSIGNED'].includes(d.status)) stops.push({ type: 'PICKUP', deliveryId: d.id, clubId: d.clubId, label: d.club?.name || 'Club', lat: d.pickupLat, lng: d.pickupLng });
    if (['READY', 'ASSIGNED', 'PICKED_UP'].includes(d.status)) stops.push({ type: 'DROP', deliveryId: d.id, label: d.dropArea || 'Drop', lat: d.dropLat, lng: d.dropLng });
  }
  return stops;
}

async function marketFor(country, db = prisma) {
  return (await db.market.findUnique({ where: { code: country } })) || { code: country, riderBaseCents: 4000, riderPerMileCents: 1000, currency: 'INR' };
}

// Everything a batch stores, worked out from its deliveries.
export function describeBatch(deliveries, market) {
  const { order, miles } = bestRoute(stopsFor(deliveries));
  const solo = deliveries.reduce((s, d) => s + (d.soloMiles || 0), 0);
  // the per-distance rate is per kilometre where the market uses kilometres, otherwise per mile
  const pay = (mi, n) => n * market.riderBaseCents + Math.round(toUnit(mi, market.code) * market.riderPerMileCents);
  return {
    stops: order.map((s, i) => ({ ...s, seq: i + 1 })),
    routeMiles: r1(miles), soloMiles: r1(solo),
    estMinutes: Math.round((miles / MPH) * 60 + order.length * STOP_MIN),
    riderPayCents: pay(miles, deliveries.length),
    soloPayCents: deliveries.reduce((s, d) => s + pay(d.soloMiles || 0, 1), 0),
    currency: market.currency
  };
}

// Would adding `cand` to `members` make a good shared trip? Returns the new route's miles or null.
function joinCost(members, cand, S) {
  if (members.length >= S.batchMaxOrders) return null;
  const nearPickup = members.some((m) => milesBetween(m.pickupLat, m.pickupLng, cand.pickupLat, cand.pickupLng) * ROAD_FACTOR <= S.batchPickupRadiusMi);
  const nearDrop = members.some((m) => milesBetween(m.dropLat, m.dropLng, cand.dropLat, cand.dropLng) * ROAD_FACTOR <= S.batchDropRadiusMi);
  if (!nearPickup || !nearDrop) return null;
  const before = bestRoute(stopsFor(members)).miles;
  const after = bestRoute(stopsFor([...members, cand])).miles;
  const added = after - before;
  if (after > S.batchMaxRouteMi) return null;
  if (added > (cand.soloMiles || 0) * (1 - S.batchMinSavingPct / 100) + 1e-9) return null;
  return { after, added };
}

const withClub = { club: { select: { id: true, name: true } } };

// ---- lifecycle -----------------------------------------------------------------------------------------

// A shipping order was placed: create its delivery (PENDING until the club has packed it).
export async function createDelivery(tx, order, club) {
  const a = order.shipAddress || {};
  const d = {
    orderId: order.id, clubId: club.id, country: club.country || a.country || 'US',
    pickupLat: club.lat, pickupLng: club.lng,
    dropLat: a.lat ?? club.lat, dropLng: a.lng ?? club.lng,
    dropArea: [a.city, a.postcode].filter(Boolean).join(' '),
    pickupPin: newPin(4), dropPin: newPin(6)
  };
  d.soloMiles = r1(soloMilesOf(d));
  return tx.delivery.create({ data: d });
}

// The club packed the order: the delivery is ready for a rider.
export async function markReady(orderId) {
  const d = await prisma.delivery.findUnique({ where: { orderId } });
  if (!d || d.status !== 'PENDING') return null;
  await prisma.delivery.update({ where: { id: d.id }, data: { status: 'READY', readyAt: new Date() } });
  await dispatchCountry(d.country).catch((e) => console.error('dispatch failed', e));
  return d.id;
}

async function loadBatchDeliveries(batchId, db = prisma) {
  return db.delivery.findMany({ where: { batchId }, include: withClub });
}

// Re-work a batch's stops and numbers after its deliveries changed. An empty batch is cancelled.
export async function refreshBatch(batchId, db = prisma) {
  const batch = await db.deliveryBatch.findUnique({ where: { id: batchId } });
  if (!batch) return null;
  const all = await loadBatchDeliveries(batchId, db);
  const live = all.filter((d) => !['CANCELLED', 'FAILED'].includes(d.status));
  const market = await marketFor(batch.country, db);
  if (!live.length) {
    const anyDone = all.some((d) => d.status === 'FAILED') && (batch.startedAt != null || all.some((d) => d.pickedUpAt != null));
    return db.deliveryBatch.update({ where: { id: batchId }, data: { status: anyDone ? 'DONE' : 'CANCELLED', stops: [], completedAt: new Date() } });
  }
  const open = live.filter((d) => d.status !== 'DELIVERED');
  if (!open.length) return db.deliveryBatch.update({ where: { id: batchId }, data: { status: 'DONE', completedAt: new Date() } });
  // numbers describe the whole trip; stops only what's left to do
  const whole = describeBatch(open, market);
  // once the first parcel is picked up the trip's miles and pay are fixed; only the remaining stops change
  const started = live.some((d) => ['PICKED_UP', 'DELIVERED'].includes(d.status));
  return db.deliveryBatch.update({ where: { id: batchId }, data: started ? { stops: whole.stops } : whole });
}

// Group READY deliveries that aren't on a trip yet. Serialized per country so concurrent dispatches never duplicate batches.
export async function dispatchCountry(country, { rebuild = false } = {}) {
  const S = await getSettings();
  const notifications = [];
  const res = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'dispatch:' + country}))`;
    const market = await marketFor(country, tx);
    if (rebuild) {
      const openBatches = await tx.deliveryBatch.findMany({ where: { country, status: 'OPEN' }, select: { id: true } });
      for (const b of openBatches) {
        await tx.delivery.updateMany({ where: { batchId: b.id }, data: { batchId: null, status: 'READY' } });
        await tx.deliveryBatch.update({ where: { id: b.id }, data: { status: 'CANCELLED', stops: [] } });
      }
    }
    const pending = await tx.delivery.findMany({ where: { country, status: 'READY', batchId: null }, include: withClub, orderBy: { readyAt: 'asc' } });
    if (!pending.length) return { placed: 0, newBatches: 0 };

    const trips = await tx.deliveryBatch.findMany({
      where: { country, status: { in: ['OPEN', 'ACCEPTED'] } },
      include: { deliveries: { include: withClub } }
    });
    const eligible = trips.filter((t) => t.deliveries.every((d) => ['READY', 'ASSIGNED'].includes(d.status)));
    const touched = new Set();
    let placed = 0, left = [];
    for (const cand of pending) {
      let best = null;
      for (const t of eligible) {
        const members = t.deliveries.filter((d) => ['READY', 'ASSIGNED'].includes(d.status));
        const c = joinCost(members, cand, S);
        if (c && (!best || c.added < best.c.added)) best = { t, c };
      }
      if (!best) { left.push(cand); continue; }
      const riderId = best.t.riderId;
      await tx.delivery.update({ where: { id: cand.id }, data: { batchId: best.t.id, riderId, status: riderId ? 'ASSIGNED' : 'READY' } });
      best.t.deliveries.push({ ...cand, batchId: best.t.id, riderId, status: riderId ? 'ASSIGNED' : 'READY' });
      touched.add(best.t.id); placed++;
      if (riderId) {
        const rider = await tx.rider.findUnique({ where: { id: riderId } });
        const o = await tx.order.findUnique({ where: { id: cand.orderId }, select: { seq: true, customerId: true } });
        if (rider) notifications.push([rider.userId, { kind: 'delivery', title: 'An order was added to your trip', body: `${orderNo(o.seq)} from ${cand.club.name} is on the way to ${cand.dropArea}.`, link: '/rider/active' }]);
        if (o?.customerId) notifications.push([o.customerId, { kind: 'order', title: `${orderNo(o.seq)} has a rider`, body: 'A delivery partner is collecting it from the club.', link: '/me/orders/' + cand.orderId }]);
      }
    }

    let newBatches = 0;
    while (left.length) {
      const seed = left.shift();
      const members = [seed];
      for (;;) {
        let best = null;
        for (const c of left) { const j = joinCost(members, c, S); if (j && (!best || j.added < best.j.added)) best = { c, j }; }
        if (!best) break;
        members.push(best.c); left = left.filter((x) => x.id !== best.c.id);
      }
      const info = describeBatch(members, market);
      const b = await tx.deliveryBatch.create({ data: { country, ...info } });
      await tx.delivery.updateMany({ where: { id: { in: members.map((m) => m.id) } }, data: { batchId: b.id } });
      newBatches++;
    }
    for (const id of touched) await refreshBatch(id, tx);
    return { placed, newBatches };
  }, { timeout: 30000 });
  for (const [uid, msg] of notifications) await notifyUser(uid, msg);
  return res;
}

// An order was cancelled before it left the club: take its delivery out of its trip.
export async function cancelDelivery(tx, orderId) {
  const d = await tx.delivery.findUnique({ where: { orderId } });
  if (!d || ['DELIVERED', 'CANCELLED'].includes(d.status)) return null;
  await tx.delivery.update({ where: { id: d.id }, data: { status: 'CANCELLED' } });
  return d.batchId;
}
export async function afterCancel(batchId) {
  if (!batchId) return;
  const b = await prisma.deliveryBatch.findUnique({ where: { id: batchId }, include: { rider: true } });
  await refreshBatch(batchId);
  if (b?.rider) await notifyUser(b.rider.userId, { kind: 'delivery', title: 'An order on your trip was cancelled', body: 'Your route has been updated.', link: '/rider/active' });
}

// Distance from a rider to a batch's first stop, for sorting the job list.
export function distanceToBatch(rider, batch) {
  const first = Array.isArray(batch.stops) ? batch.stops[0] : null;
  if (!first || rider.lat == null) return null;
  return r1(road(rider, first));
}

// Money and miles Armerd saved by batching, over a set of finished or planned trips.
export function savings(batches) {
  const multi = batches.filter((b) => b.soloMiles > 0);
  const solo = multi.reduce((s, b) => s + b.soloMiles, 0);
  const real = multi.reduce((s, b) => s + b.routeMiles, 0);
  return {
    soloMiles: r1(solo), routeMiles: r1(real), savedMiles: r1(Math.max(0, solo - real)),
    savedPct: solo > 0 ? Math.round((Math.max(0, solo - real) / solo) * 100) : 0,
    savedPayCents: multi.reduce((s, b) => s + Math.max(0, b.soloPayCents - b.riderPayCents), 0)
  };
}
