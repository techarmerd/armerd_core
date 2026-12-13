// Demo data: one live club with a real-looking catalog, a club waiting for review,
// one still onboarding, players, members, orders in every stage, string jobs and a return.
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/db.js';
import { createOrder } from '../src/lib/checkout.js';
import { advanceOrder } from '../src/lib/orders.js';
import { move } from '../src/lib/stock.js';
import { convertClubToInr } from '../src/lib/currency.js';
import { LEVELS, EXTRA_PRODUCTS, NEW_TEMPLATES } from './catalog.js';
import { ALL_TEMPLATES } from './templates.js';
import { seedMasters } from './seed-masters.js';
import { seedClubs } from './seed-clubs.js';
import { seedPlatform } from './seed-platform.js';
import { seedDelivery } from './seed-delivery.js';

const PASSWORD = 'armerd123';

function dateInTimezone(timeZone, daysAgo = 0) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date()).map(({ type, value }) => [type, value]));
  const date = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) - daysAgo));
  return date.toISOString().slice(0, 10);
}

async function main() {
  if (!process.argv.includes('--allow-demo-data')) {
    throw new Error('Demo seed refused. Pass --allow-demo-data only for an isolated demo database; never use demo accounts on a production database.');
  }

  const existing = await prisma.user.findUnique({ where: { email: 'admin@armerd.com' } });
  if (existing) {
    console.log('Seed data already present. Run `npm run db:reset` to start over.');
    return;
  }
  const hash = await bcrypt.hash(PASSWORD, 10);
  const user = (email, name, extra = {}) => prisma.user.create({ data: { email, name, passwordHash: hash, ...extra } });

  // ---------- Category templates ----------
  const T = {};
  for (const [sport, name, attributes, variantOptions] of ALL_TEMPLATES) {
    T[name] = await prisma.categoryTemplate.create({ data: { sport, name, attributes, variantOptions } });
  }

  // ---------- People ----------
  await user('admin@armerd.com', 'Armerd Ops', { isAdmin: true, adminRole: 'SUPER' });
  const owner = await user('owner@riverside.test', 'Dana Whitfield', { phone: '(425) 555-0110' });
  const manager = await user('manager@riverside.test', 'Luis Moreno');
  const stringer = await user('stringer@riverside.test', 'Hana Ito');
  const anika = await user('anika@player.test', 'Anika Sharma', { phone: '(425) 555-0187' });
  const mei = await user('mei@player.test', 'Mei Chen');
  const jordan = await user('jordan@player.test', 'Jordan Ortiz');
  const eastOwner = await user('owner@eastgate.test', 'Wei Zhang');
  const summitOwner = await user('owner@summit.test', 'Marcus Lee');

  // ---------- Riverside (live) ----------
  const club = await prisma.club.create({
    data: { slug: 'riverside', name: 'Riverside Racquet Club', city: 'Everett, WA', country: 'US', currency: 'USD', postcode: '98201', lat: 47.9790, lng: -122.2021, sports: ['Tennis', 'Badminton', 'Padel', 'Pickleball'], status: 'LIVE', stripeAccountId: 'acct_mock_riverside' }
  });
  const shop = await prisma.location.create({ data: { clubId: club.id, name: 'Pro shop', isDefault: true } });
  const desk = await prisma.location.create({ data: { clubId: club.id, name: 'Court desk' } });
  await prisma.clubStaff.createMany({
    data: [
      { clubId: club.id, userId: owner.id, role: 'OWNER' },
      { clubId: club.id, userId: manager.id, role: 'STAFF' },
      { clubId: club.id, userId: stringer.id, role: 'STAFF' }
    ]
  });

  const V = {};
  async function product(p, variants) {
    const created = await prisma.product.create({
      data: { clubId: club.id, name: p.name, brand: p.brand, sport: p.sport, category: p.category, templateId: T[p.category]?.id, attributes: { ...p.attributes, ...(LEVELS[p.name] && { level: LEVELS[p.name] }) }, sellOnline: p.sellOnline ?? true, allowStringing: !!p.allowStringing }
    });
    for (const v of variants) {
      const row = await prisma.variant.create({
        data: { clubId: club.id, productId: created.id, sku: v.sku, options: v.options || {}, priceCents: v.price, costCents: v.cost ?? Math.round(v.price * 0.6), unit: v.unit || 'each', reorderPoint: v.reorder ?? 2, isService: !!v.service }
      });
      V[v.sku] = row;
      if (v.qty) await move(prisma, { clubId: club.id, variantId: row.id, locationId: shop.id, qty: v.qty, reason: 'RECEIVE', ref: 'Opening stock' });
      if (v.desk) await move(prisma, { clubId: club.id, variantId: row.id, locationId: desk.id, qty: v.desk, reason: 'RECEIVE', ref: 'Opening stock' });
    }
    return created;
  }

  await product({ name: 'Stringing service', sport: 'Service', category: 'Service', sellOnline: false }, [{ sku: 'SVC-STRING', price: 2800, service: true }]);
  await product({ name: 'Paddle rental', sport: 'Pickleball', category: 'Service', sellOnline: false }, [{ sku: 'SVC-RENTAL', price: 500, service: true }]);
  await product({ name: 'Astrox 88D Pro', brand: 'Yonex', sport: 'Badminton', category: 'Badminton racquet', allowStringing: true, attributes: { balance: 'Head heavy', shaft: 'Stiff', maxTension: '28' } }, [
    { sku: 'YX-AX88D-3U-G5', options: { weight: '3U', grip: 'G5' }, price: 23900, qty: 1 },
    { sku: 'YX-AX88D-3U-G6', options: { weight: '3U', grip: 'G6' }, price: 23900, qty: 0 },
    { sku: 'YX-AX88D-4U-G5', options: { weight: '4U', grip: 'G5' }, price: 23900, qty: 4 },
    { sku: 'YX-AX88D-4U-G6', options: { weight: '4U', grip: 'G6' }, price: 23900, qty: 2 }
  ]);
  await product({ name: 'Nanoflare 700', brand: 'Yonex', sport: 'Badminton', category: 'Badminton racquet', allowStringing: true, attributes: { balance: 'Head light', shaft: 'Medium' } }, [
    { sku: 'YX-NF700-4U-G5', options: { weight: '4U', grip: 'G5' }, price: 18900, qty: 4 },
    { sku: 'YX-NF700-5U-G5', options: { weight: '5U', grip: 'G5' }, price: 18900, qty: 2 }
  ]);
  await product({ name: 'Aerosensa 30 shuttlecocks', brand: 'Yonex', sport: 'Badminton', category: 'Balls & shuttles', attributes: { type: 'Feather' } }, [
    { sku: 'YX-AS30-77', options: { pack: 'Tube of 12 · speed 77' }, price: 3400, qty: 12, desk: 8, reorder: 10 },
    { sku: 'YX-AS30-78', options: { pack: 'Tube of 12 · speed 78' }, price: 3400, qty: 10, desk: 4, reorder: 6 }
  ]);
  await product({ name: 'BG80 string reel', brand: 'Yonex', sport: 'Badminton', category: 'String', sellOnline: false, attributes: { gauge: '0.68 mm', material: 'Multifilament' } }, [
    { sku: 'YX-BG80-R', options: { gauge: '0.68 mm' }, price: 0, unit: 'm', qty: 520, reorder: 60, cost: 55 }
  ]);
  await product({ name: 'Pure Aero 98', brand: 'Babolat', sport: 'Tennis', category: 'Tennis racquet', allowStringing: true, attributes: { headSize: '98', pattern: '16x20', weight: '305' } }, [
    { sku: 'BB-PA98-L2', options: { grip: 'L2' }, price: 26900, qty: 3 },
    { sku: 'BB-PA98-L3', options: { grip: 'L3' }, price: 26900, qty: 4 },
    { sku: 'BB-PA98-L4', options: { grip: 'L4' }, price: 26900, qty: 2 }
  ]);
  await product({ name: 'RPM Blast reel', brand: 'Babolat', sport: 'Tennis', category: 'String', sellOnline: false, attributes: { gauge: '1.25 mm', material: 'Co-poly' } }, [
    { sku: 'BB-RPM-R', options: { gauge: '1.25 mm' }, price: 0, unit: 'm', qty: 38, reorder: 60, cost: 80 }
  ]);
  await product({ name: 'Championship tennis balls', brand: 'Penn', sport: 'Tennis', category: 'Balls & shuttles', attributes: { type: 'Pressurized' } }, [
    { sku: 'PN-CHAMP-3', options: { pack: 'Can of 3' }, price: 699, qty: 40, desk: 24, reorder: 12 }
  ]);
  await product({ name: 'Gel-Resolution 9', brand: 'Asics', sport: 'Tennis', category: 'Court shoes', attributes: { court: 'Hard court' } }, [
    { sku: 'AS-GR9-8', options: { size: 'US 8' }, price: 15995, qty: 2 },
    { sku: 'AS-GR9-9', options: { size: 'US 9' }, price: 15995, qty: 3 },
    { sku: 'AS-GR9-10', options: { size: 'US 10' }, price: 15995, qty: 1 }
  ]);
  await product({ name: 'Padel Pro S', brand: 'Head', sport: 'Padel', category: 'Padel racquet', attributes: { shape: 'Teardrop', core: 'Soft EVA' } }, [
    { sku: 'HD-PPS-360', options: { weight: '360 g' }, price: 22995, qty: 0 },
    { sku: 'HD-PPS-370', options: { weight: '370 g' }, price: 22995, qty: 2 }
  ]);
  await product({ name: 'Padel balls', brand: 'Head', sport: 'Padel', category: 'Balls & shuttles', attributes: { type: 'Pressurized' } }, [
    { sku: 'HD-PB-3', options: { pack: 'Tube of 3' }, price: 950, qty: 30, reorder: 10 }
  ]);
  await product({ name: 'Perseus 16mm', brand: 'Joola', sport: 'Pickleball', category: 'Pickleball paddle', attributes: { core: '16 mm', usap: 'Yes' } }, [
    { sku: 'JL-PER16-STD', options: { shape: 'Standard' }, price: 22995, qty: 3 },
    { sku: 'JL-PER16-ELG', options: { shape: 'Elongated' }, price: 22995, qty: 2 }
  ]);
  await product({ name: 'X-40 outdoor balls', brand: 'Franklin', sport: 'Pickleball', category: 'Balls & shuttles', attributes: { type: 'Outdoor' } }, [
    { sku: 'FR-X40-3', options: { pack: '3-pack' }, price: 1199, qty: 4, desk: 10, reorder: 6 },
    { sku: 'FR-X40-12', options: { pack: '12-pack' }, price: 3999, qty: 6 }
  ]);
  await product({ name: 'Evolution basketball', brand: 'Wilson', sport: 'Basketball', category: 'Basketball', attributes: { surface: 'Indoor' } }, [
    { sku: 'WL-EVO-6', options: { size: 'Size 6' }, price: 8499, qty: 3 },
    { sku: 'WL-EVO-7', options: { size: 'Size 7' }, price: 8499, qty: 4 }
  ]);
  await product({ name: 'Pro overgrip 3-pack', brand: 'Wilson', sport: 'Tennis', category: 'Accessories' }, [
    { sku: 'WL-OG-3', options: { color: 'White' }, price: 750, qty: 25, desk: 20, reorder: 10 }
  ]);
  for (const [p, variants] of EXTRA_PRODUCTS) await product(p, variants);

  // ---------- Members ----------
  const mAnika = await prisma.membership.create({ data: { clubId: club.id, userId: anika.id, memberNo: 'M-1042', name: 'Anika Sharma', email: 'anika@player.test', limitCents: 50000 } });
  const mMei = await prisma.membership.create({ data: { clubId: club.id, userId: mei.id, memberNo: 'M-0877', name: 'Mei Chen', email: 'mei@player.test', limitCents: 50000 } });
  await prisma.membership.createMany({
    data: [
      { clubId: club.id, memberNo: 'M-1120', name: 'Priya Rao' },
      { clubId: club.id, memberNo: 'M-0931', name: 'Sun-Hee Kim', limitCents: 50000 },
      { clubId: club.id, memberNo: 'M-1003', name: 'Kwame Osei' },
      { clubId: club.id, memberNo: 'M-0450', name: 'Tom Walsh' }
    ]
  });
  const mJordan = await prisma.membership.create({ data: { clubId: club.id, userId: jordan.id, name: 'Jordan Ortiz', email: 'jordan@player.test', isMember: false, limitCents: 0 } });

  // ---------- Orders ----------
  const staffActor = { actorKind: 'STAFF', actorName: 'Luis Moreno' };
  const order = (opts) => prisma.$transaction((tx) => createOrder(tx, { club, locationId: shop.id, actorKind: 'PLAYER', ...opts }));
  const age = (o, hours) => prisma.order.update({ where: { id: o.id }, data: { createdAt: new Date(Date.now() - hours * 3600e3) } });

  // POS sales today
  await order({ channel: 'POS', fulfilment: 'IN_STORE', paymentMethod: 'CARD', lines: [{ variantId: V['WL-OG-3'].id, qty: 2 }, { variantId: V['PN-CHAMP-3'].id, qty: 3 }], ...staffActor });
  await order({ channel: 'POS', fulfilment: 'IN_STORE', paymentMethod: 'UPI', membership: mAnika, customer: anika, lines: [{ variantId: V['YX-AS30-77'].id, qty: 1 }, { variantId: V['SVC-STRING'].id, qty: 1 }], ...staffActor });
  await order({ channel: 'POS', fulfilment: 'IN_STORE', paymentMethod: 'CASH', lines: [{ variantId: V['FR-X40-3'].id, qty: 2 }], ...staffActor });

  // Online: strung racquet for pickup, charged to account (Mei) -> picking
  const o1 = await order({ channel: 'ONLINE', fulfilment: 'PICKUP', paymentMethod: 'ACCOUNT', membership: mMei, customer: mei, lines: [{ variantId: V['YX-AX88D-4U-G5'].id, qty: 1, stringing: { stringName: 'Yonex BG80', tension: '26 lbs', stringVariantId: V['YX-BG80-R'].id, metres: 10 } }, { variantId: V['YX-AS30-77'].id, qty: 1 }], actorName: 'Mei Chen' });
  await advanceOrder(o1.id, staffActor);
  const meiBalance = (await prisma.membership.findUnique({ where: { id: mMei.id }, select: { balanceCents: true } })).balanceCents;
  const meiStatement = await prisma.statement.create({ data: { clubId: club.id, membershipId: mMei.id, totalCents: meiBalance } });
  await prisma.accountEntry.updateMany({ where: { membershipId: mMei.id, statementId: null }, data: { statementId: meiStatement.id } });

  // Online: ship, card (Jordan) -> new, 3 days old (late)
  const o2 = await order({ channel: 'ONLINE', fulfilment: 'SHIP', paymentMethod: 'CARD', membership: mJordan, customer: jordan, shipAddress: { line1: '[ADDRESS]', city: 'Seattle', postcode: '98101' }, lines: [{ variantId: V['WL-EVO-7'].id, qty: 1 }], actorName: 'Jordan Ortiz' });
  await age(o2, 72);

  // Online: pay at pickup (Anika) -> ready
  const o3 = await order({ channel: 'ONLINE', fulfilment: 'PICKUP', paymentMethod: 'PAY_AT_PICKUP', membership: mAnika, customer: anika, lines: [{ variantId: V['AS-GR9-8'].id, qty: 1 }], actorName: 'Anika Sharma' });
  await advanceOrder(o3.id, staffActor);
  await advanceOrder(o3.id, staffActor);

  // Online: completed card order (Anika), with a return request
  const o4 = await order({ channel: 'ONLINE', fulfilment: 'PICKUP', paymentMethod: 'CARD', membership: mAnika, customer: anika, lines: [{ variantId: V['YX-AS30-77'].id, qty: 2 }], actorName: 'Anika Sharma' });
  const { pickupCode: o4Code } = await prisma.order.findUnique({ where: { id: o4.id }, omit: { pickupCode: false } });
  for (let i = 0; i < 3; i++) await advanceOrder(o4.id, i === 2 ? { ...staffActor, pickupCode: o4Code } : staffActor);
  const line = await prisma.orderLine.findFirst({ where: { orderId: o4.id } });
  await prisma.returnRequest.create({ data: { clubId: club.id, orderId: o4.id, reason: 'Wrong item or size', note: 'Ordered speed 77, our hall needs 78.', preferred: 'EXCHANGE', lines: { create: [{ orderLineId: line.id, qty: 1 }] } } });
  await prisma.orderEvent.create({ data: { orderId: o4.id, message: 'Return requested · Wrong item or size', actorKind: 'PLAYER', actorName: 'Anika Sharma' } });

  // Walk-in string jobs
  await prisma.stringJob.createMany({
    data: [
      { clubId: club.id, customerName: 'Rohan Patel', racquet: 'Babolat Pure Aero 98', stringName: 'RPM Blast 1.25', stringVariantId: V['BB-RPM-R'].id, metres: 12, tension: '52/50 lbs', dueAt: new Date(Date.now() + 5 * 3600e3) },
      { clubId: club.id, customerName: 'Kwame Osei', racquet: 'Wilson Blade 98', stringName: 'Own string', tension: '55 lbs', dueAt: new Date(Date.now() + 30 * 3600e3) },
      { clubId: club.id, customerName: 'Sun-Hee Kim', racquet: 'Li-Ning Axforce 80', stringName: 'Yonex BG80', stringVariantId: V['YX-BG80-R'].id, metres: 10, tension: '27 lbs', status: 'IN_PROGRESS', dueAt: new Date(Date.now() + 3 * 3600e3) }
    ]
  });

  // A damaged-stock entry
  await move(prisma, { clubId: club.id, variantId: V['PN-CHAMP-3'].id, locationId: shop.id, qty: -2, reason: 'DAMAGE', note: 'Punctured cans' });
  await prisma.damageLog.create({ data: { clubId: club.id, variantId: V['PN-CHAMP-3'].id, qty: 2, cause: 'Punctured in storage', outcome: 'WRITE_OFF', costCents: 840 } });
  await convertClubToInr(club.id, prisma);

  // ---------- Other clubs ----------
  const east = await prisma.club.create({ data: { slug: 'eastgate', name: 'Eastgate Shuttle Club', city: 'Bellevue, WA', country: 'US', currency: 'USD', postcode: '98004', lat: 47.6101, lng: -122.2015, sports: ['Badminton'], status: 'REVIEW', stripeAccountId: 'acct_mock_eastgate' } });
  await prisma.location.create({ data: { clubId: east.id, name: 'Pro shop', isDefault: true } });
  await prisma.clubStaff.create({ data: { clubId: east.id, userId: eastOwner.id, role: 'OWNER' } });
  await prisma.product.create({ data: { clubId: east.id, name: 'Stringing service', sport: 'Service', category: 'Service', sellOnline: false, variants: { create: [{ clubId: east.id, sku: 'SVC-STRING', priceCents: 2500, isService: true }] } } });
  await prisma.product.create({ data: { clubId: east.id, name: 'Mavis 350 nylon shuttles', brand: 'Yonex', sport: 'Badminton', category: 'Balls & shuttles', variants: { create: [{ clubId: east.id, sku: 'YX-M350-M', options: { pack: 'Tube of 6 · medium' }, priceCents: 1900 }] } } });
  await convertClubToInr(east.id, prisma);

  const summit = await prisma.club.create({ data: { slug: 'summit', name: 'Summit Pickleball', city: 'Tacoma, WA', country: 'US', postcode: '98402', lat: 47.2529, lng: -122.4443, sports: ['Pickleball'], createdAt: new Date(Date.now() - 9 * 86400e3) } });
  await prisma.location.create({ data: { clubId: summit.id, name: 'Pro shop', isDefault: true } });
  await prisma.clubStaff.create({ data: { clubId: summit.id, userId: summitOwner.id, role: 'OWNER' } });

  console.log('Master catalogue:', await seedMasters(prisma));
  console.log('International clubs:', await seedClubs(prisma));
  console.log('Platform data:', await seedPlatform(prisma));
  console.log('Delivery:', await seedDelivery(prisma));

  // Give the club cash-up and billing screens a small history to demonstrate.
  const seededClub = await prisma.club.findUnique({ where: { id: club.id }, select: { currency: true, timezone: true } });
  const cash = (units) => units * 100;
  await prisma.cashUp.createMany({
    data: [
      { clubId: club.id, day: dateInTimezone(seededClub.timezone, 2), floatCents: cash(100), expectedCashCents: cash(172), countedCashCents: cash(172), varianceCents: 0, cardCents: cash(284), closedById: owner.id },
      { clubId: club.id, day: dateInTimezone(seededClub.timezone, 1), floatCents: cash(100), expectedCashCents: cash(165), countedCashCents: cash(164), varianceCents: -cash(1), cardCents: cash(316), note: 'Demo count was one currency unit short; discrepancy noted.', closedById: owner.id }
    ]
  });

  console.log(`
Seeded. Every account uses the password "${PASSWORD}".
  Armerd admin      admin@armerd.com
  Club owner        owner@riverside.test     (Riverside, live)
  Club manager      manager@riverside.test
  Stringer          stringer@riverside.test
  Player (member)   anika@player.test        (M-1042, can charge to account)
  Player (member)   mei@player.test
  Player (guest)    jordan@player.test
  Owner in review   owner@eastgate.test
  Owner onboarding  owner@summit.test
`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
