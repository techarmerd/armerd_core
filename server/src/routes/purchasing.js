import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, badRequest, notFound } from '../lib/http.js';
import { roles, staffVenueLocationId } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { move, requireClubLocation } from '../lib/stock.js';
import { notify } from '../lib/notify.js';
import { poNo } from '../lib/money.js';
import { buildPurchaseOrderPdf } from '../lib/poPdf.js';

// ================= Club-scoped purchasing: /api/clubs/:clubId/... =================
// Reordering low stock from a vendor: draft -> sent -> (vendor) confirmed -> shipped -> received.
// The vendor side lives in routes/vendor.js, reached through a no-login link on the PO.
const r = Router({ mergeParams: true });
const manage = roles('OWNER'); // purchasing exposes costs and vendors: owner only

const poInclude = {
  vendor: true,
  lines: { include: { variant: { select: { sku: true, options: true, productId: true, reorderPoint: true } } } },
  events: { orderBy: { createdAt: 'asc' } }
};
const present = (po) => ({ ...po, number: poNo(po.seq) });

function logEvent(db, purchaseOrderId, message, actorKind = 'STAFF', actorName = null) {
  return db.purchaseOrderEvent.create({ data: { purchaseOrderId, message, actorKind, actorName } });
}

// ---------- Vendors ----------
const vendorSchema = z.object({
  name: z.string().trim().min(2, 'Enter a vendor name').max(100),
  contactName: z.string().trim().max(100).optional().or(z.literal('')),
  gstNo: z.string().trim().toUpperCase().max(30).optional().or(z.literal('')),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  phone: z.string().trim().max(30).optional().or(z.literal(''))
});

const vendorFields = (b) => ({
  name: b.name,
  contactName: b.contactName || null,
  gstNo: b.gstNo || null,
  address: b.address || null,
  email: b.email || null,
  phone: b.phone || null
});

r.get('/vendors', manage, async (req, res) => {
  res.json(await prisma.vendor.findMany({ where: { clubId: req.club.id }, orderBy: { name: 'asc' } }));
});

r.post('/vendors', manage, async (req, res) => {
  const body = parse(vendorSchema, req.body);
  const vendor = await prisma.vendor.create({ data: { clubId: req.club.id, ...vendorFields(body) } });
  await audit(req, { clubId: req.club.id, action: 'vendor.created', target: vendor.name });
  res.status(201).json(vendor);
});

r.patch('/vendors/:id', manage, async (req, res) => {
  const body = parse(vendorSchema, req.body);
  const existing = await prisma.vendor.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!existing) throw notFound('Vendor not found');
  const vendor = await prisma.vendor.update({ where: { id: existing.id }, data: vendorFields(body) });
  await audit(req, { clubId: req.club.id, action: 'vendor.updated', target: vendor.name });
  res.json(vendor);
});

// ---------- Purchase orders ----------
r.get('/purchase-orders', manage, async (req, res) => {
  const where = { clubId: req.club.id };
  if (req.query.status) where.status = String(req.query.status);
  const rows = await prisma.purchaseOrder.findMany({ where, include: poInclude, orderBy: { createdAt: 'desc' } });
  res.json(rows.map(present));
});

r.get('/purchase-orders/:id', manage, async (req, res) => {
  const po = await prisma.purchaseOrder.findFirst({ where: { id: req.params.id, clubId: req.club.id }, include: poInclude });
  if (!po) throw notFound('Purchase order not found');
  res.json(present(po));
});

r.get('/purchase-orders/:id/pdf', manage, async (req, res) => {
  const po = await prisma.purchaseOrder.findFirst({ where: { id: req.params.id, clubId: req.club.id }, include: poInclude });
  if (!po) throw notFound('Purchase order not found');
  const num = poNo(po.seq);
  const pdf = buildPurchaseOrderPdf({ ...po, number: num, club: req.club });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${num}.pdf"`);
  res.send(pdf);
});

const createSchema = z.object({
  vendorId: z.string(),
  note: z.string().trim().optional(),
  lines: z.array(z.object({
    variantId: z.string(),
    qty: z.number().int().positive().max(10000),
    costCents: z.number().int().min(0)
  })).min(1, 'Add at least one item')
});

r.post('/purchase-orders', manage, async (req, res) => {
  const body = parse(createSchema, req.body);
  const vendor = await prisma.vendor.findFirst({ where: { id: body.vendorId, clubId: req.club.id } });
  if (!vendor) throw notFound('Vendor not found');
  const variants = await prisma.variant.findMany({ where: { id: { in: body.lines.map((l) => l.variantId) }, clubId: req.club.id }, include: { product: true } });
  const byId = Object.fromEntries(variants.map((v) => [v.id, v]));
  const lines = body.lines.map((l) => {
    const v = byId[l.variantId];
    if (!v) throw badRequest('An item in this order is no longer in your catalog');
    const optText = Object.values(v.options || {}).join(' ');
    return { variantId: v.id, name: v.product.name + (optText ? ' · ' + optText : ''), qtyOrdered: l.qty, costCents: l.costCents };
  });
  const totalCostCents = lines.reduce((s, l) => s + l.qtyOrdered * l.costCents, 0);
  const po = await prisma.$transaction(async (tx) => {
    const created = await tx.purchaseOrder.create({ data: { clubId: req.club.id, vendorId: vendor.id, note: body.note || null, totalCostCents, lines: { create: lines } } });
    await logEvent(tx, created.id, 'Draft created', 'STAFF', req.user.name);
    return tx.purchaseOrder.findUnique({ where: { id: created.id }, include: poInclude });
  });
  await audit(req, { clubId: req.club.id, action: 'po.created', target: vendor.name, data: { totalCostCents } });
  res.status(201).json(present(po));
});

const updateSchema = z.object({
  vendorId: z.string().optional(),
  note: z.string().trim().optional(),
  lines: z.array(z.object({
    variantId: z.string(),
    qty: z.number().int().positive().max(10000),
    costCents: z.number().int().min(0)
  })).min(1, 'Add at least one item').optional()
});

r.patch('/purchase-orders/:id', manage, async (req, res) => {
  const body = parse(updateSchema, req.body);
  const po = await prisma.purchaseOrder.findFirst({ where: { id: req.params.id, clubId: req.club.id }, include: { lines: true } });
  if (!po) throw notFound('Purchase order not found');
  if (po.status !== 'DRAFT') throw badRequest('Only a draft can be edited');
  await prisma.$transaction(async (tx) => {
    if (body.lines) {
      const variants = await tx.variant.findMany({ where: { id: { in: body.lines.map((l) => l.variantId) }, clubId: req.club.id }, include: { product: true } });
      const byId = Object.fromEntries(variants.map((v) => [v.id, v]));
      await tx.purchaseOrderLine.deleteMany({ where: { purchaseOrderId: po.id } });
      let totalCostCents = 0;
      for (const l of body.lines) {
        const v = byId[l.variantId];
        if (!v) throw badRequest('An item in this order is no longer in your catalog');
        const optText = Object.values(v.options || {}).join(' ');
        await tx.purchaseOrderLine.create({ data: { purchaseOrderId: po.id, variantId: v.id, name: v.product.name + (optText ? ' · ' + optText : ''), qtyOrdered: l.qty, costCents: l.costCents } });
        totalCostCents += l.qty * l.costCents;
      }
      await tx.purchaseOrder.update({ where: { id: po.id }, data: { totalCostCents, ...(body.vendorId && { vendorId: body.vendorId }), ...(body.note !== undefined && { note: body.note || null }) } });
    } else {
      await tx.purchaseOrder.update({ where: { id: po.id }, data: { ...(body.vendorId && { vendorId: body.vendorId }), ...(body.note !== undefined && { note: body.note || null }) } });
    }
  });
  const fresh = await prisma.purchaseOrder.findUnique({ where: { id: po.id }, include: poInclude });
  res.json(present(fresh));
});

r.post('/purchase-orders/:id/send', manage, async (req, res) => {
  const po = await prisma.purchaseOrder.findFirst({ where: { id: req.params.id, clubId: req.club.id }, include: { vendor: true, lines: true } });
  if (!po) throw notFound('Purchase order not found');
  if (po.status !== 'DRAFT') throw badRequest('This order was already sent');
  if (!po.lines.length) throw badRequest('Add at least one item first');
  await prisma.$transaction(async (tx) => {
    await tx.purchaseOrder.update({ where: { id: po.id }, data: { status: 'SENT' } });
    await logEvent(tx, po.id, 'Sent to ' + po.vendor.name, 'STAFF', req.user.name);
  });
  const link = (process.env.APP_URL || '') + '/vendor/' + po.accessToken;
  notify(po.vendor.email, `New purchase order ${poNo(po.seq)} from ${req.club.name} (${po.lines.length} item${po.lines.length === 1 ? '' : 's'}). Review and confirm: ${link}`);
  const fresh = await prisma.purchaseOrder.findUnique({ where: { id: po.id }, include: poInclude });
  await audit(req, { clubId: req.club.id, action: 'po.sent', target: po.vendor.name });
  res.json(present(fresh));
});

r.post('/purchase-orders/:id/receive', manage, async (req, res) => {
  const body = parse(z.object({
    locationId: z.string().optional(),
    lines: z.array(z.object({ lineId: z.string(), qty: z.number().int().min(0) })).min(1)
  }), req.body);
  const po = await prisma.purchaseOrder.findFirst({ where: { id: req.params.id, clubId: req.club.id }, include: { lines: true } });
  if (!po) throw notFound('Purchase order not found');
  if (!['SENT', 'CONFIRMED', 'SHIPPED'].includes(po.status)) throw badRequest('Nothing to receive on this order');
  const locationId = await requireClubLocation(req.club.id, body.locationId, prisma, staffVenueLocationId(req));
  const byId = Object.fromEntries(po.lines.map((l) => [l.id, l]));

  await prisma.$transaction(async (tx) => {
    let anyReceived = false;
    for (const l of body.lines) {
      const line = byId[l.lineId];
      if (!line || l.qty <= 0) continue;
      const qty = Math.min(l.qty, line.qtyOrdered - line.qtyReceived);
      if (qty <= 0) continue;
      await move(tx, { clubId: req.club.id, variantId: line.variantId, locationId, qty, reason: 'RECEIVE', ref: poNo(po.seq), userId: req.user.id });
      await tx.purchaseOrderLine.update({ where: { id: line.id }, data: { qtyReceived: { increment: qty } } });
      anyReceived = true;
    }
    if (!anyReceived) throw badRequest('Nothing left to receive on those lines');
    const fresh = await tx.purchaseOrderLine.findMany({ where: { purchaseOrderId: po.id } });
    const complete = fresh.every((l) => l.qtyReceived >= l.qtyOrdered);
    await tx.purchaseOrder.update({ where: { id: po.id }, data: { status: complete ? 'RECEIVED' : 'SHIPPED' } });
    await logEvent(tx, po.id, complete ? 'Fully received — stock updated' : 'Partial delivery received — stock updated', 'STAFF', req.user.name);
  });
  await audit(req, { clubId: req.club.id, action: 'po.received', target: poNo(po.seq), data: body.lines });
  const fresh = await prisma.purchaseOrder.findUnique({ where: { id: po.id }, include: poInclude });
  res.json(present(fresh));
});

r.post('/purchase-orders/:id/cancel', manage, async (req, res) => {
  const po = await prisma.purchaseOrder.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!po) throw notFound('Purchase order not found');
  if (['SHIPPED', 'RECEIVED', 'CANCELLED'].includes(po.status)) throw badRequest('This order is too far along to cancel');
  await prisma.$transaction(async (tx) => {
    await tx.purchaseOrder.update({ where: { id: po.id }, data: { status: 'CANCELLED' } });
    await logEvent(tx, po.id, 'Cancelled', 'STAFF', req.user.name);
  });
  await audit(req, { clubId: req.club.id, action: 'po.cancelled', target: poNo(po.seq) });
  const fresh = await prisma.purchaseOrder.findUnique({ where: { id: po.id }, include: poInclude });
  res.json(present(fresh));
});

export default r;
