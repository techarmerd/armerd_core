import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest } from '../lib/http.js';
import { audit } from '../lib/audit.js';
import { requireClubLocation, move } from '../lib/stock.js';
import { notify } from '../lib/notify.js';
import { notifyUser } from '../lib/notifyUser.js';
import { event } from '../lib/orders.js';
import { actorName, staffVenueLocationId } from '../lib/auth.js';

const r = Router({ mergeParams: true });
const NEXT = { RECEIVED: 'IN_PROGRESS', IN_PROGRESS: 'READY', READY: 'COLLECTED' };

r.get('/string-jobs', async (req, res) => {
  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const jobs = await prisma.stringJob.findMany({
    where: { clubId: req.club.id, OR: [{ status: { not: 'COLLECTED' } }, { updatedAt: { gte: since } }] },
    orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
    include: { order: { select: { seq: true, paymentStatus: true, paymentMethod: true, channel: true } } }
  });
  res.json(jobs);
});

r.post('/string-jobs', async (req, res) => {
  const body = parse(z.object({
    customerName: z.string().trim().min(2, 'Who is the racquet for?'),
    racquet: z.string().trim().min(2, 'Describe the racquet'),
    stringName: z.string().trim().min(2),
    stringVariantId: z.string().optional().nullable(),
    metres: z.number().int().min(0).default(0),
    tension: z.string().trim().min(1),
    dueAt: z.string().datetime().optional(),
    notes: z.string().optional()
  }), req.body);
  const job = await prisma.stringJob.create({ data: { ...body, clubId: req.club.id, dueAt: body.dueAt ? new Date(body.dueAt) : new Date(Date.now() + 86400000) } });
  await audit(req, { clubId: req.club.id, action: 'string_job.created', target: job.id });
  res.status(201).json(job);
});

// Moves a job forward. Finishing a job uses string from stock; marking ready tells the player.
r.post('/string-jobs/:id/advance', async (req, res) => {
  const job = await prisma.stringJob.findFirst({ where: { id: req.params.id, clubId: req.club.id }, include: { order: { include: { customer: true } } } });
  if (!job) throw notFound('String job not found');
  const next = NEXT[job.status];
  if (!next) throw badRequest('This job is already collected');
  await prisma.$transaction(async (tx) => {
    await tx.stringJob.update({ where: { id: job.id }, data: { status: next } });
    if (next === 'READY') {
      if (job.stringVariantId) {
        const sv = await tx.variant.findFirst({ where: { id: job.stringVariantId, clubId: req.club.id }, select: { unit: true } });
        const deduct = sv?.unit === 'each' ? 1 : (job.metres || 0);
        if (deduct > 0) {
          const locationId = await requireClubLocation(req.club.id, req.body?.locationId, tx, staffVenueLocationId(req));
          await move(tx, { clubId: req.club.id, variantId: job.stringVariantId, locationId, qty: -deduct, reason: 'STRING_USE', ref: 'String job', userId: req.user.id });
        }
      }
      if (job.orderId) await event(tx, job.orderId, `Strung · ${job.stringName} at ${job.tension}`, req.actorKind, actorName(req));
      await notifyUser(job.customerId || job.order?.customerId, { kind: 'stringing', title: `Your ${job.racquet} is strung`, body: `It’s ready to collect at ${req.club.name}.`, link: job.orderId ? '/me/orders/' + job.orderId : '/me' }, tx);
    }
  });
  res.json({ ok: true, status: next });
});

export default r;
