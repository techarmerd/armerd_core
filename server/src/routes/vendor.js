import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest } from '../lib/http.js';
import { poNo } from '../lib/money.js';
import { buildPurchaseOrderPdf } from '../lib/poPdf.js';

// ================= Vendor side: /api/vendor/:token =================
// No login: the accessToken in the URL is the vendor's key to their one purchase order. This
// mirrors how the rest of the app mocks an external party (payments.js, notify.js) rather than
// building real vendor accounts.
export const vendor = Router();

const include = {
  vendor: true,
  club: { select: { name: true, city: true, addressLine: true, postcode: true, phone: true, currency: true } },
  lines: { include: { variant: { select: { sku: true } } } },
  events: { orderBy: { createdAt: 'asc' } }
};

async function findByToken(token) {
  const po = await prisma.purchaseOrder.findUnique({ where: { accessToken: token }, include });
  if (!po) throw notFound('This link is no longer valid');
  return po;
}

vendor.get('/:token', async (req, res) => {
  const po = await findByToken(req.params.token);
  res.json({ ...po, number: poNo(po.seq) });
});

vendor.get('/:token/pdf', async (req, res) => {
  const po = await findByToken(req.params.token);
  const num = poNo(po.seq);
  const pdf = buildPurchaseOrderPdf({ ...po, number: num });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${num}.pdf"`);
  res.send(pdf);
});

vendor.post('/:token/confirm', async (req, res) => {
  const po = await findByToken(req.params.token);
  if (po.status !== 'SENT') throw badRequest('This order can’t be confirmed right now');
  await prisma.$transaction(async (tx) => {
    await tx.purchaseOrder.update({ where: { id: po.id }, data: { status: 'CONFIRMED' } });
    await tx.purchaseOrderEvent.create({ data: { purchaseOrderId: po.id, message: 'Vendor confirmed the order', actorKind: 'VENDOR', actorName: po.vendor.name } });
  });
  res.json({ ...(await findByToken(req.params.token)), number: poNo(po.seq) });
});

vendor.post('/:token/ship', async (req, res) => {
  const body = parse(z.object({ note: z.string().trim().max(300).optional() }), req.body || {});
  const po = await findByToken(req.params.token);
  if (po.status !== 'CONFIRMED') throw badRequest('Confirm the order before marking it shipped');
  await prisma.$transaction(async (tx) => {
    await tx.purchaseOrder.update({ where: { id: po.id }, data: { status: 'SHIPPED' } });
    await tx.purchaseOrderEvent.create({ data: { purchaseOrderId: po.id, message: 'Vendor shipped the order' + (body.note ? ' · ' + body.note : ''), actorKind: 'VENDOR', actorName: po.vendor.name } });
  });
  res.json({ ...(await findByToken(req.params.token)), number: poNo(po.seq) });
});
