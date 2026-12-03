import { Router } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, HttpError, badRequest, notFound, forbidden } from '../lib/http.js';
import { signToken, publicUser, requireAuth } from '../lib/auth.js';
import { advanceOrder, MAX_CODE_ATTEMPTS } from '../lib/orders.js';
import { refreshBatch, distanceToBatch } from '../lib/dispatch.js';
import { notifyUser } from '../lib/notifyUser.js';
import { orderNo } from '../lib/money.js';

const r = Router();

// Becoming a delivery partner: creates the account and an application Armerd must approve.
r.post('/apply', async (req, res) => {
  const b = parse(z.object({
    name: z.string().trim().min(2, 'Enter your name'),
    email: z.string().trim().toLowerCase().email('Enter a valid email'),
    phone: z.string().trim().min(7, 'Enter a phone number we can reach you on'),
    password: z.string().min(8, 'Use at least 8 characters'),
    vehicle: z.enum(['BIKE', 'SCOOTER', 'CAR']),
    country: z.string().trim().length(2),
    city: z.string().trim().max(60).optional()
  }), req.body);
  if (await prisma.user.findUnique({ where: { email: b.email } })) throw new HttpError(409, 'An account with this email already exists. Use a different email for your delivery account.');
  const market = await prisma.market.findUnique({ where: { code: b.country.toUpperCase() } });
  if (!market || !market.enabled) throw badRequest('Armerd delivery isn’t open in that country yet.');
  const user = await prisma.user.create({
    data: { name: b.name, email: b.email, phone: b.phone, passwordHash: await bcrypt.hash(b.password, 10), rider: { create: { phone: b.phone, vehicle: b.vehicle, country: market.code, city: b.city || null } } }
  });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

// Everything below is for signed-in riders.
r.use(requireAuth, async (req, _res, next) => {
  req.rider = await prisma.rider.findUnique({ where: { userId: req.user.id } });
  if (!req.rider) return next(forbidden('This is for Armerd delivery partners. Sign in from “Delivery partner sign in” in the footer.'));
  next();
});
const active = (req, _res, next) => (req.rider.status === 'ACTIVE' ? next() : next(forbidden(req.rider.status === 'PENDING' ? 'Your application is still being reviewed.' : 'Your delivery account is suspended. Contact Armerd support.')));

const riderOut = (rd, user) => ({ id: rd.id, status: rd.status, online: rd.online, vehicle: rd.vehicle, country: rd.country, city: rd.city, phone: rd.phone, lat: rd.lat, lng: rd.lng, lastSeenAt: rd.lastSeenAt, name: user.name, email: user.email });

r.get('/me', async (req, res) => {
  const [market, today] = await Promise.all([
    prisma.market.findUnique({ where: { code: req.rider.country } }),
    prisma.deliveryBatch.findFirst({ where: { riderId: req.rider.id, status: { in: ['ACCEPTED', 'IN_PROGRESS'] } }, select: { id: true } })
  ]);
  res.json({ ...riderOut(req.rider, req.user), currency: market?.currency || 'INR', activeBatchId: today?.id || null });
});

r.put('/me', async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).optional(), phone: z.string().trim().min(7).optional(), vehicle: z.enum(['BIKE', 'SCOOTER', 'CAR']).optional(), city: z.string().trim().max(60).optional() }), req.body);
  if (b.name) await prisma.user.update({ where: { id: req.user.id }, data: { name: b.name } });
  const rd = await prisma.rider.update({ where: { id: req.rider.id }, data: { ...(b.phone && { phone: b.phone }), ...(b.vehicle && { vehicle: b.vehicle }), ...(b.city !== undefined && { city: b.city }) } });
  if (b.phone) await prisma.user.update({ where: { id: req.user.id }, data: { phone: b.phone } });
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  res.json(riderOut(rd, user));
});

// Go online/offline, and keep the position fresh (the app sends it while online).
r.post('/status', active, async (req, res) => {
  const b = parse(z.object({ online: z.boolean().optional(), lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional() }), req.body);
  if (b.online === false) {
    const busy = await prisma.deliveryBatch.count({ where: { riderId: req.rider.id, status: { in: ['ACCEPTED', 'IN_PROGRESS'] } } });
    if (busy) throw badRequest('Finish or release your current trip before going offline.');
  }
  const rd = await prisma.rider.update({ where: { id: req.rider.id }, data: { ...(b.online !== undefined && { online: b.online }), ...(b.lat != null && { lat: b.lat, lng: b.lng, lastSeenAt: new Date() }) } });
  res.json(riderOut(rd, req.user));
});

// Trips waiting for a rider, nearest first. No customer names or street addresses: just clubs, areas and pay.
r.get('/jobs', active, async (req, res) => {
  const [batches, market, mine] = await Promise.all([
    prisma.deliveryBatch.findMany({ where: { country: req.rider.country, status: 'OPEN' }, orderBy: { createdAt: 'asc' }, take: 50 }),
    prisma.market.findUnique({ where: { code: req.rider.country } }),
    prisma.deliveryBatch.count({ where: { riderId: req.rider.id, status: { in: ['ACCEPTED', 'IN_PROGRESS'] } } })
  ]);
  const jobs = batches.map((b) => {
    const stops = b.stops || [];
    return {
      id: b.id, orders: new Set(stops.map((s) => s.deliveryId)).size, routeMiles: b.routeMiles, estMinutes: b.estMinutes, payCents: b.riderPayCents,
      awayMi: distanceToBatch(req.rider, b), createdAt: b.createdAt,
      stops: stops.map((s) => ({ seq: s.seq, type: s.type, label: s.label }))
    };
  }).sort((a, b) => (a.awayMi ?? 1e9) - (b.awayMi ?? 1e9));
  res.json({ online: req.rider.online, currency: market?.currency || 'INR', hasActive: mine > 0, jobs });
});

// The full picture of a trip the rider owns, with the details they need on the road.
async function tripFor(riderId, batchId) {
  const batch = await prisma.deliveryBatch.findFirst({ where: { id: batchId, riderId } });
  if (!batch) return null;
  const deliveries = await prisma.delivery.findMany({
    where: { batchId }, omit: { pickupPin: false },
    include: { club: { select: { name: true, addressLine: true, city: true, phone: true, postcode: true } }, order: { select: { seq: true, customerName: true, shipAddress: true, lines: { select: { name: true, qty: true } }, customer: { select: { phone: true } } } } }
  });
  const by = Object.fromEntries(deliveries.map((d) => [d.id, d]));
  const stops = (batch.stops || []).map((s) => {
    const d = by[s.deliveryId];
    if (!d) return null;
    const done = s.type === 'PICKUP' ? !['READY', 'ASSIGNED'].includes(d.status) : ['DELIVERED', 'FAILED', 'CANCELLED'].includes(d.status);
    if (s.type === 'PICKUP') return { seq: s.seq, type: 'PICKUP', deliveryId: d.id, done, order: orderNo(d.order.seq), club: d.club.name, address: d.club.addressLine || [d.club.city, d.club.postcode].filter(Boolean).join(', '), phone: d.club.phone, items: d.order.lines.reduce((n, l) => n + l.qty, 0), pickupPin: done ? null : d.pickupPin, lat: d.pickupLat, lng: d.pickupLng };
    const a = d.order.shipAddress || {};
    return { seq: s.seq, type: 'DROP', deliveryId: d.id, done, status: d.status, order: orderNo(d.order.seq), name: d.order.customerName, phone: d.order.customer?.phone || null, address: [a.line1, a.city, a.postcode].filter(Boolean).join(', '), ready: d.status === 'PICKED_UP', lat: d.dropLat, lng: d.dropLng };
  }).filter(Boolean);
  return { id: batch.id, status: batch.status, routeMiles: batch.routeMiles, soloMiles: batch.soloMiles, estMinutes: batch.estMinutes, payCents: batch.riderPayCents, currency: batch.currency, stops };
}

r.get('/active', active, async (req, res) => {
  const b = await prisma.deliveryBatch.findFirst({ where: { riderId: req.rider.id, status: { in: ['ACCEPTED', 'IN_PROGRESS'] } }, select: { id: true } });
  res.json({ trip: b ? await tripFor(req.rider.id, b.id) : null });
});

// Take a trip. The update only succeeds if nobody else got there first.
r.post('/batches/:id/accept', active, async (req, res) => {
  if (!req.rider.online) throw badRequest('Go online to take trips.');
  const mine = await prisma.deliveryBatch.count({ where: { riderId: req.rider.id, status: { in: ['ACCEPTED', 'IN_PROGRESS'] } } });
  if (mine) throw badRequest('Finish your current trip before taking another.');
  const won = await prisma.deliveryBatch.updateMany({ where: { id: req.params.id, status: 'OPEN', riderId: null, country: req.rider.country }, data: { status: 'ACCEPTED', riderId: req.rider.id, acceptedAt: new Date() } });
  if (won.count !== 1) throw new HttpError(409, 'Another rider just took that trip.');
  const ds = await prisma.delivery.findMany({ where: { batchId: req.params.id }, include: { order: { select: { id: true, seq: true, customerId: true } } } });
  await prisma.delivery.updateMany({ where: { batchId: req.params.id, status: 'READY' }, data: { status: 'ASSIGNED', riderId: req.rider.id } });
  for (const d of ds) {
    await prisma.orderEvent.create({ data: { orderId: d.orderId, message: `Delivery partner ${req.user.name} accepted the delivery`, actorKind: 'SYSTEM' } });
    await notifyUser(d.order.customerId, { kind: 'order', title: `${orderNo(d.order.seq)} has a rider`, body: `${req.user.name} will collect it from the club and bring it to you.`, link: '/me/orders/' + d.orderId });
  }
  res.json(await tripFor(req.rider.id, req.params.id));
});

// Hand a trip back, only while nothing has been picked up yet. It returns to the pool.
r.post('/batches/:id/release', active, async (req, res) => {
  const b = await prisma.deliveryBatch.findFirst({ where: { id: req.params.id, riderId: req.rider.id, status: 'ACCEPTED' } });
  if (!b) throw badRequest('You can only hand back a trip before picking anything up.');
  await prisma.deliveryBatch.update({ where: { id: b.id }, data: { status: 'OPEN', riderId: null, acceptedAt: null } });
  await prisma.delivery.updateMany({ where: { batchId: b.id }, data: { status: 'READY', riderId: null } });
  res.json({ ok: true });
});

// The player shows their 6-digit delivery code; the rider enters it. Five wrong tries lock the stop and
// Armerd support steps in.
r.post('/deliveries/:id/deliver', active, async (req, res) => {
  const b = parse(z.object({ code: z.string().max(12) }), req.body);
  const d = await prisma.delivery.findFirst({ where: { id: req.params.id, riderId: req.rider.id }, omit: { dropPin: false, dropAttempts: false } });
  if (!d) throw notFound('Delivery not found');
  if (d.status !== 'PICKED_UP') throw badRequest(d.status === 'DELIVERED' ? 'Already delivered.' : 'Collect this order from the club first (the club confirms with your pickup PIN).');
  if (d.dropAttempts >= MAX_CODE_ATTEMPTS) throw badRequest('Too many wrong codes. Contact Armerd support to complete this delivery.');
  const given = String(b.code).replace(/\D/g, '');
  if (given.length !== 6) throw badRequest('Enter the 6-digit delivery code from the player’s order page.');
  if (!crypto.timingSafeEqual(Buffer.from(given), Buffer.from(d.dropPin))) {
    const tries = d.dropAttempts + 1;
    await prisma.delivery.update({ where: { id: d.id }, data: { dropAttempts: tries } });
    const left = MAX_CODE_ATTEMPTS - tries;
    throw badRequest(left > 0 ? `That code is wrong. ${left} ${left === 1 ? 'try' : 'tries'} left.` : 'That code is wrong. This stop is now locked: contact Armerd support.');
  }
  await advanceOrder(d.orderId, { actorKind: 'RIDER', actorName: req.user.name, viaRider: true, note: 'delivery code verified' });
  res.json(await tripFor(req.rider.id, d.batchId));
});

// Couldn't deliver: the order stays with the rider, Armerd support decides what happens next.
export const FAIL_REASONS = ['CUSTOMER_UNAVAILABLE', 'WRONG_ADDRESS', 'REFUSED', 'DAMAGED', 'OTHER'];
r.post('/deliveries/:id/fail', active, async (req, res) => {
  const b = parse(z.object({ reason: z.enum(FAIL_REASONS), note: z.string().trim().max(300).optional() }), req.body);
  const d = await prisma.delivery.findFirst({ where: { id: req.params.id, riderId: req.rider.id }, include: { order: { select: { seq: true, customerId: true } } } });
  if (!d) throw notFound('Delivery not found');
  if (d.status !== 'PICKED_UP') throw badRequest('Only an order you are carrying can be marked as not delivered.');
  if (b.reason === 'OTHER' && !b.note) throw badRequest('Say what happened.');
  await prisma.delivery.update({ where: { id: d.id }, data: { status: 'FAILED', failedReason: b.reason, failedNote: b.note || null } });
  await prisma.orderEvent.create({ data: { orderId: d.orderId, message: `Delivery attempt failed · ${b.reason.toLowerCase().replace(/_/g, ' ')}${b.note ? ' · ' + b.note : ''}`, actorKind: 'RIDER', actorName: req.user.name } });
  await notifyUser(d.order.customerId, { kind: 'order', title: `We couldn’t deliver ${orderNo(d.order.seq)}`, body: 'Armerd support will contact you to arrange another try or a refund.', link: '/me/orders/' + d.orderId });
  await refreshBatch(d.batchId);
  res.json(await tripFor(req.rider.id, d.batchId));
});

r.get('/earnings', active, async (req, res) => {
  const done = await prisma.deliveryBatch.findMany({ where: { riderId: req.rider.id, status: 'DONE' }, orderBy: { completedAt: 'desc' }, take: 200, include: { deliveries: { select: { status: true } } } });
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const week = new Date(start.getTime() - 6 * 86400000);
  const sum = (rows) => rows.reduce((s, b) => s + b.riderPayCents, 0);
  const count = (rows) => rows.reduce((s, b) => s + b.deliveries.filter((d) => d.status === 'DELIVERED').length, 0);
  const t = done.filter((b) => b.completedAt >= start), w = done.filter((b) => b.completedAt >= week);
  res.json({
    currency: done[0]?.currency || (await prisma.market.findUnique({ where: { code: req.rider.country } }))?.currency || 'INR',
    today: { cents: sum(t), trips: t.length, deliveries: count(t) },
    week: { cents: sum(w), trips: w.length, deliveries: count(w) },
    all: { cents: sum(done), trips: done.length, deliveries: count(done) },
    recent: done.slice(0, 20).map((b) => ({ id: b.id, completedAt: b.completedAt, payCents: b.riderPayCents, miles: b.routeMiles, orders: b.deliveries.length, savedMiles: Math.max(0, Math.round((b.soloMiles - b.routeMiles) * 10) / 10) }))
  });
});

export default r;
