// Demo data for Armerd delivery: rider pay per market, delivery partners (one awaiting approval),
// deliveries for the delivery orders already in the database, and a few packed orders in London and
// Everett so batching can be seen working. Safe to re-run.
//   npm --prefix server run db:delivery
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/db.js';
import { createOrder } from '../src/lib/checkout.js';
import { stockFor, defaultLocationId } from '../src/lib/stock.js';
import { createDelivery, markReady } from '../src/lib/dispatch.js';

// Rider pay per delivery + per route mile, in each market's currency (minor units).
export const PAY = { US: [400, 100], GB: [350, 90], IN: [4000, 1000], AU: [500, 120], CA: [500, 120] };

const RIDERS = [
  ['rider.tom@armerd.test', 'Tom Hale', '+44 7700 900101', 'BIKE', 'GB', 'London', 'ACTIVE', true, 51.5075, -0.1100],
  ['rider.asha@armerd.test', 'Asha Rao', '+44 7700 900102', 'SCOOTER', 'GB', 'London', 'ACTIVE', true, 51.5030, -0.0900],
  ['rider.ben@armerd.test', 'Ben Cole', '+44 7700 900103', 'CAR', 'GB', 'London', 'ACTIVE', false, null, null],
  ['rider.nina@armerd.test', 'Nina Park', '+44 7700 900104', 'BIKE', 'GB', 'London', 'PENDING', false, null, null],
  ['rider.marcus@armerd.test', 'Marcus Lee', '(425) 555-0140', 'CAR', 'US', 'Everett', 'ACTIVE', true, 47.9830, -122.2040]
];

// Drop-off points for the demo orders. [club slug, area label, lat, lng]
const DROPS = [
  ['thames-london', 'Shoreditch E1', 51.5230, -0.0780, '14 Rivington Street'],
  ['thames-london', 'Hackney E8', 51.5310, -0.0750, '22 Mare Street'],
  ['borough-london', 'Bermondsey SE1', 51.4985, -0.0800, '8 Tower Bridge Road'],
  ['thames-london', 'Clapham SW4', 51.4600, -0.1500, '31 Venn Street'],
  ['riverside', 'Everett 98201', 47.9930, -122.2010, '1104 Colby Avenue']
];

export async function seedDelivery(db = prisma) {
  const out = {};
  for (const [code, [base, perMile]] of Object.entries(PAY)) {
    await db.market.updateMany({ where: { code }, data: { riderBaseCents: base, riderPerMileCents: perMile } });
  }

  // Deliveries for delivery orders that exist already, matching how far each order got.
  const ship = await db.order.findMany({ where: { fulfilment: 'SHIP', channel: 'ONLINE', status: { not: 'CANCELLED' }, delivery: null }, include: { club: true } });
  for (const o of ship) {
    const d = await createDelivery(db, o, o.club);
    const status = { NEW: 'PENDING', PICKING: 'PENDING', READY: 'READY', SHIPPED: 'PICKED_UP', COMPLETED: 'DELIVERED' }[o.status] || 'PENDING';
    await db.delivery.update({ where: { id: d.id }, data: { status, readyAt: status === 'PENDING' ? null : o.createdAt, ...(status === 'DELIVERED' && { deliveredAt: o.updatedAt || new Date() }) } });
  }
  out.backfilled = ship.length;

  // Riders
  const hash = await bcrypt.hash('armerd123', 10);
  for (const [email, name, phone, vehicle, country, city, status, online, lat, lng] of RIDERS) {
    const user = (await db.user.findUnique({ where: { email } })) || (await db.user.create({ data: { email, name, phone, passwordHash: hash } }));
    const data = { phone, vehicle, country, city, status, online, lat, lng, lastSeenAt: online ? new Date() : null };
    await db.rider.upsert({ where: { userId: user.id }, update: online ? { online, lat, lng, lastSeenAt: new Date() } : {}, create: { userId: user.id, ...data } });
  }
  out.riders = RIDERS.length;

  // Packed orders waiting for a rider (only once)
  {
    const anika = await db.user.findUnique({ where: { email: 'anika@player.test' } });
    let made = 0;
    for (const [slug, area, lat, lng, line1] of DROPS) {
      const club = await db.club.findUnique({ where: { slug } });
      if (!club) continue;
      if (await db.delivery.count({ where: { clubId: club.id, dropArea: area, status: { in: ['READY', 'ASSIGNED'] } } })) continue;
      const locationId = await defaultLocationId(club.id);
      const stock = await stockFor(club.id);
      const pool = await db.variant.findMany({ take: 25, where: { clubId: club.id, product: { sellOnline: true }, id: { in: Object.keys(stock).filter((k) => (stock[k].byLocation[locationId] ?? 0) > 2) } } });
      const v = pool[Math.floor(Math.random() * pool.length)];
      if (!v) continue;
      const order = await db.$transaction((tx) => createOrder(tx, {
        club, channel: 'ONLINE', fulfilment: 'SHIP', paymentMethod: 'CARD', membership: null, customer: anika, customerName: anika.name, locationId,
        shipAddress: { line1, city: area.replace(/ [A-Z0-9]+$/, ''), postcode: area.split(' ').pop(), country: club.country, lat, lng },
        lines: [{ variantId: v.id, qty: 1 }], actorKind: 'PLAYER', actorName: anika.name
      }), { timeout: 20000 });
      await db.order.update({ where: { id: order.id }, data: { status: 'READY' } });
      await db.orderEvent.create({ data: { orderId: order.id, message: 'Packed', actorKind: 'STAFF', actorName: 'Front desk' } });
      made++;
    }
    for (const d of await db.delivery.findMany({ where: { status: 'PENDING', order: { status: 'READY' } }, orderBy: { createdAt: 'asc' } })) await markReady(d.orderId);
    out.packed = made;
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(await seedDelivery());
  await prisma.$disconnect();
}
