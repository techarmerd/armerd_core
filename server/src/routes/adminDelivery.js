import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, badRequest, notFound } from '../lib/http.js';
import { needs } from '../lib/perms.js';
import { audit } from '../lib/audit.js';
import { advanceOrder } from '../lib/orders.js';
import { dispatchCountry, refreshBatch, savings } from '../lib/dispatch.js';
import { notifyUser } from '../lib/notifyUser.js';
import { orderNo } from '../lib/money.js';

const r = Router();
const reason = (req) => {
  if (!req.adminReason || String(req.adminReason).trim().length < 3) throw badRequest('Give a reason; it is kept in the audit log');
  return String(req.adminReason).trim();
};
const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

r.get('/delivery/overview', async (_req, res) => {
  const since = new Date(Date.now() - 30 * 86400000);
  const [byStatus, riders, batches, failed, markets, openBatches] = await Promise.all([
    prisma.delivery.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.rider.findMany({ select: { status: true, online: true, country: true } }),
    prisma.deliveryBatch.findMany({ where: { createdAt: { gte: since }, status: { in: ['DONE', 'IN_PROGRESS', 'ACCEPTED', 'OPEN'] } }, select: { status: true, soloMiles: true, routeMiles: true, soloPayCents: true, riderPayCents: true, currency: true, country: true, completedAt: true, deliveries: { select: { id: true } } } }),
    prisma.delivery.count({ where: { status: 'FAILED' } }),
    prisma.market.findMany({ select: { code: true, currency: true, name: true } }),
    prisma.deliveryBatch.count({ where: { status: 'OPEN' } })
  ]);
  const count = Object.fromEntries(byStatus.map((s) => [s.status, s._count._all]));
  const multi = batches.filter((b) => b.deliveries.length > 1);
  const today = dayStart();
  res.json({
    deliveries: count, failed, openBatches,
    riders: { active: riders.filter((x) => x.status === 'ACTIVE').length, online: riders.filter((x) => x.status === 'ACTIVE' && x.online).length, pending: riders.filter((x) => x.status === 'PENDING').length, suspended: riders.filter((x) => x.status === 'SUSPENDED').length },
    deliveredToday: batches.filter((b) => b.status === 'DONE' && b.completedAt >= today).reduce((s, b) => s + b.deliveries.length, 0),
    batching: {
      trips: batches.length, sharedTrips: multi.length,
      ordersPerTrip: batches.length ? Math.round((batches.reduce((s, b) => s + b.deliveries.length, 0) / batches.length) * 10) / 10 : 0,
      ...savings(batches)
    },
    markets
  });
});

const batchRow = (b) => ({
  id: b.id, country: b.country, status: b.status, createdAt: b.createdAt, acceptedAt: b.acceptedAt, completedAt: b.completedAt,
  routeMiles: b.routeMiles, soloMiles: b.soloMiles, savedMiles: Math.max(0, Math.round((b.soloMiles - b.routeMiles) * 10) / 10),
  estMinutes: b.estMinutes, payCents: b.riderPayCents, soloPayCents: b.soloPayCents, currency: b.currency,
  rider: b.rider ? { id: b.rider.id, name: b.rider.user.name, vehicle: b.rider.vehicle } : null,
  stops: b.stops, orders: b.deliveries.map((d) => ({ deliveryId: d.id, orderId: d.orderId, number: orderNo(d.order.seq), status: d.status, club: d.club.name, area: d.dropArea }))
});
const batchInclude = { rider: { include: { user: { select: { name: true } } } }, deliveries: { include: { club: { select: { name: true } }, order: { select: { seq: true } } } } };

r.get('/delivery/batches', async (req, res) => {
  const status = String(req.query.status || '');
  const rows = await prisma.deliveryBatch.findMany({ where: status ? { status } : { status: { in: ['OPEN', 'ACCEPTED', 'IN_PROGRESS'] } }, orderBy: { createdAt: 'desc' }, take: 100, include: batchInclude });
  res.json(rows.map(batchRow));
});

r.get('/delivery/deliveries', async (req, res) => {
  const status = String(req.query.status || '');
  const rows = await prisma.delivery.findMany({
    where: status ? { status } : {}, orderBy: { createdAt: 'desc' }, take: 100,
    include: { club: { select: { name: true, currency: true } }, rider: { include: { user: { select: { name: true } } } }, order: { select: { id: true, seq: true, customerName: true, totalCents: true } } }
  });
  res.json(rows.map((d) => ({ id: d.id, country: d.country, orderId: d.orderId, number: orderNo(d.order.seq), customer: d.order.customerName, club: d.club.name, status: d.status, area: d.dropArea, soloMiles: d.soloMiles, rider: d.rider?.user.name || null, batchId: d.batchId, failedReason: d.failedReason, failedNote: d.failedNote, readyAt: d.readyAt, pickedUpAt: d.pickedUpAt, deliveredAt: d.deliveredAt, createdAt: d.createdAt })));
});

r.get('/delivery/riders', async (req, res) => {
  const status = String(req.query.status || '');
  const rows = await prisma.rider.findMany({ where: status ? { status } : {}, orderBy: { createdAt: 'desc' }, include: { user: { select: { name: true, email: true } }, deliveries: { where: { status: 'DELIVERED' }, select: { id: true } }, batches: { where: { status: { in: ['ACCEPTED', 'IN_PROGRESS'] } }, select: { id: true } } } });
  res.json(rows.map((x) => ({ id: x.id, name: x.user.name, email: x.user.email, phone: x.phone, vehicle: x.vehicle, country: x.country, city: x.city, status: x.status, online: x.online, lastSeenAt: x.lastSeenAt, delivered: x.deliveries.length, onTrip: x.batches.length > 0, createdAt: x.createdAt })));
});

const riderAction = (name, to, text) => r.post(`/delivery/riders/:id/${name}`, needs('delivery'), async (req, res) => {
  const why = reason(req);
  const rd = await prisma.rider.findUnique({ where: { id: req.params.id }, include: { user: true } });
  if (!rd) throw notFound('Rider not found');
  if (to === 'SUSPENDED') {
    const busy = await prisma.deliveryBatch.count({ where: { riderId: rd.id, status: { in: ['ACCEPTED', 'IN_PROGRESS'] } } });
    if (busy) throw badRequest('This rider is on a trip. Reassign it first, or wait until it is done.');
  }
  await prisma.rider.update({ where: { id: rd.id }, data: { status: to, ...(to !== 'ACTIVE' && { online: false }) } });
  await audit(req, { action: `admin.rider_${name}`, target: rd.user.email, data: { reason: why } });
  await notifyUser(rd.userId, { kind: 'delivery', title: text, body: to === 'SUSPENDED' ? why : null, link: '/rider' });
  res.json({ ok: true });
});
riderAction('approve', 'ACTIVE', 'You’re approved to deliver with Armerd');
riderAction('suspend', 'SUSPENDED', 'Your delivery account was suspended');
riderAction('reinstate', 'ACTIVE', 'Your delivery account is active again');

// Re-plan every unassigned trip in a country from scratch, so late orders can join earlier ones.
r.post('/delivery/dispatch', needs('delivery'), async (req, res) => {
  const b = parse(z.object({ country: z.string().length(2) }), req.body);
  const out = await dispatchCountry(b.country.toUpperCase(), { rebuild: true });
  await audit(req, { action: 'admin.dispatch_run', target: b.country, data: out });
  res.json(out);
});

r.post('/delivery/batches/:id/assign', needs('delivery'), async (req, res) => {
  const why = reason(req);
  const b = parse(z.object({ riderId: z.string() }), req.body);
  const batch = await prisma.deliveryBatch.findUnique({ where: { id: req.params.id } });
  if (!batch) throw notFound('Trip not found');
  if (!['OPEN', 'ACCEPTED'].includes(batch.status)) throw badRequest('Only a trip that hasn’t started can be reassigned.');
  const rd = await prisma.rider.findUnique({ where: { id: b.riderId } });
  if (!rd || rd.status !== 'ACTIVE' || rd.country !== batch.country) throw badRequest('Choose an active rider in the same country.');
  const busy = await prisma.deliveryBatch.count({ where: { riderId: rd.id, status: { in: ['ACCEPTED', 'IN_PROGRESS'] }, id: { not: batch.id } } });
  if (busy) throw badRequest('That rider is already on a trip.');
  await prisma.deliveryBatch.update({ where: { id: batch.id }, data: { riderId: rd.id, status: 'ACCEPTED', acceptedAt: new Date() } });
  await prisma.delivery.updateMany({ where: { batchId: batch.id, status: { in: ['READY', 'ASSIGNED'] } }, data: { riderId: rd.id, status: 'ASSIGNED' } });
  await audit(req, { action: 'admin.trip_assigned', target: batch.id, data: { riderId: rd.id, reason: why } });
  await notifyUser(rd.userId, { kind: 'delivery', title: 'Armerd assigned you a trip', body: null, link: '/rider/active' });
  res.json({ ok: true });
});

// Failed deliveries wait here for a decision.
r.post('/delivery/deliveries/:id/retry', needs('delivery'), async (req, res) => {
  const why = reason(req);
  const d = await prisma.delivery.findUnique({ where: { id: req.params.id }, include: { order: true } });
  if (!d) throw notFound('Delivery not found');
  if (d.status !== 'FAILED') throw badRequest('Only a failed delivery can be retried.');
  // Reset both delivery AND order back to READY so the next rider's pickup PIN can be verified at handover.
  await prisma.$transaction(async (tx) => {
    await tx.delivery.update({
      where: { id: d.id },
      data: { status: 'READY', riderId: null, batchId: null, failedReason: null, failedNote: null, dropAttempts: 0, pickupAttempts: 0, pickedUpAt: null, readyAt: new Date() }
    });
    if (d.order.status === 'SHIPPED') {
      await tx.order.update({ where: { id: d.orderId }, data: { status: 'READY' } });
    }
    await tx.orderEvent.create({ data: { orderId: d.orderId, message: 'Delivery re-booked by Armerd · ' + why, actorKind: 'ADMIN' } });
  });
  if (d.batchId) await refreshBatch(d.batchId);
  await dispatchCountry(d.country);
  await audit(req, { action: 'admin.delivery_retry', target: orderNo(d.order.seq), data: { reason: why } });
  res.json({ ok: true });
});

r.post('/delivery/deliveries/:id/cancel', needs('delivery'), async (req, res) => {
  const why = reason(req);
  const d = await prisma.delivery.findUnique({ where: { id: req.params.id }, include: { order: true } });
  if (!d) throw notFound('Delivery not found');
  if (!['FAILED', 'READY', 'ASSIGNED'].includes(d.status)) throw badRequest('This delivery can’t be cancelled now.');
  await prisma.delivery.update({ where: { id: d.id }, data: { status: 'CANCELLED' } });
  await prisma.orderEvent.create({ data: { orderId: d.orderId, message: 'Delivery cancelled by Armerd · ' + why + ' (refund through the order)', actorKind: 'ADMIN' } });
  if (d.batchId) await refreshBatch(d.batchId);
  await audit(req, { action: 'admin.delivery_cancelled', target: orderNo(d.order.seq), data: { reason: why } });
  res.json({ ok: true });
});

// Last resort when the code can't be used (the player lost it, the app failed): complete on a human's word.
r.post('/delivery/deliveries/:id/complete', needs('delivery'), async (req, res) => {
  const why = reason(req);
  const d = await prisma.delivery.findUnique({ where: { id: req.params.id }, include: { order: true } });
  if (!d) throw notFound('Delivery not found');
  if (!['PICKED_UP', 'FAILED'].includes(d.status)) throw badRequest('Only an order that has left the club can be completed.');
  if (d.status === 'FAILED') await prisma.delivery.update({ where: { id: d.id }, data: { status: 'PICKED_UP', failedReason: null, failedNote: null } });
  await advanceOrder(d.orderId, { actorKind: 'ADMIN', actorName: req.user.name, viaRider: true, manualReason: 'Armerd admin: ' + why, canOverride: true, note: 'completed by Armerd: ' + why });
  await audit(req, { action: 'admin.delivery_completed', target: orderNo(d.order.seq), data: { reason: why } });
  res.json({ ok: true });
});

export default r;
