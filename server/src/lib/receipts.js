import { prisma } from './db.js';
import { orderNo } from './money.js';
import { getClubModules } from './features.js';

// Everything a printed document needs, as plain data. The web app prints it with the browser; a tablet app can send the
// same data to a thermal printer. The packing slip never contains the player's delivery code or the rider's pickup PIN.
export async function printData(orderId, clubId) {
  const o = await prisma.order.findFirst({
    where: { id: orderId, clubId },
    include: {
      lines: { include: { variant: { select: { sku: true, options: true, isService: true } } } },
      customer: { select: { name: true, phone: true } },
      delivery: { include: { rider: { select: { vehicle: true, user: { select: { name: true } } } } } },
      club: { select: { name: true, timezone: true, addressLine: true, city: true, postcode: true, phone: true, currency: true, returnWindowDays: true, returnInstructions: true } }
    }
  });
  if (!o) return null;
  const mods = await getClubModules();
  const [loc, venue] = await Promise.all([
    o.locationId ? prisma.location.findUnique({ where: { id: o.locationId }, select: { name: true } }) : null,
    o.locationId ? prisma.venue.findFirst({ where: { clubId, locationId: o.locationId }, select: { name: true, city: true, addressLine: true, phone: true, returnWindowDays: true } }) : null
  ]);
  const parts = Array.isArray(o.payments) && o.payments.length ? o.payments : [{ method: o.paymentMethod, cents: o.totalCents }];
  const a = o.shipAddress || null;
  const clubInfo = venue ? {
    ...o.club,
    name: `${o.club.name} · ${venue.name}`,
    city: venue.city ?? o.club.city,
    addressLine: venue.addressLine ?? o.club.addressLine,
    phone: venue.phone ?? o.club.phone,
    returnWindowDays: venue.returnWindowDays ?? o.club.returnWindowDays
  } : o.club;
  return {
    club: clubInfo,
    order: {
      id: o.id, number: orderNo(o.seq), createdAt: o.createdAt, channel: o.channel, fulfilment: o.fulfilment, status: o.status,
      customerName: o.customerName, customerPhone: o.customer?.phone || null, pickFrom: (mods.locations || venue) ? (loc?.name || null) : null
    },
    lines: o.lines.map((l) => ({ id: l.id, name: l.name, sku: l.variant?.sku || null, isService: !!l.variant?.isService, qty: l.qty, unitCents: l.unitCents, totalCents: l.qty * l.unitCents })),
    totals: {
      subtotalCents: o.subtotalCents, discountCents: o.discountCents, discountLabel: o.discountLabel, taxCents: o.taxCents, shipCents: o.shipCents,
      totalCents: o.totalCents, storeCreditCents: o.storeCreditCents || 0, refundedCents: o.refundedCents, paymentStatus: o.paymentStatus,
      payments: parts.map((p) => ({ method: p.method, cents: p.cents }))
    },
    // Delivery: who it's for and where. The rider and the delivery status are shown so the packer can check the right person collects it.
    delivery: o.fulfilment === 'SHIP' ? {
      address: a ? { line1: a.line1 || '', city: a.city || '', postcode: a.postcode || '', country: a.country || '' } : null,
      status: o.delivery?.status || null, rider: o.delivery?.rider ? { name: o.delivery.rider.user?.name || null, vehicle: o.delivery.rider.vehicle } : null
    } : null
  };
}
