// Platform data for the Armerd admin side: markets (currency, tax, FX), the Armerd team, club currency
// conversion, demo orders, payouts, disputes, catalogue requests and search logs. Safe to re-run.
//   npm --prefix server run db:platform
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/db.js';
import { createOrder } from '../src/lib/checkout.js';
import { stockFor, defaultLocationId } from '../src/lib/stock.js';
import { computePeriod, weekStart } from '../src/lib/finance.js';

export const MARKETS = [
  ['US', 'United States', 'USD', 1, 800, 15], ['IN', 'India', 'INR', 0.012, 1800, 15], ['GB', 'United Kingdom', 'GBP', 1.27, 2000, 15],
  ['AU', 'Australia', 'AUD', 0.66, 1000, 15], ['CA', 'Canada', 'CAD', 0.73, 1300, 15]
];

function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export async function seedPlatform(db = prisma) {
  const out = {};
  const hash = await bcrypt.hash('armerd123', 10);

  // ---- markets ----
  for (const [code, name, currency, fxToUsd, taxBps, deliveryRadiusMi] of MARKETS) {
    await db.market.upsert({ where: { code }, update: {}, create: { code, name, currency, fxToUsd, taxBps, deliveryRadiusMi } });
  }
  const markets = Object.fromEntries((await db.market.findMany()).map((m) => [m.code, m]));

  // ---- Armerd team ----
  await db.user.updateMany({ where: { email: 'admin@armerd.com' }, data: { isAdmin: true, adminRole: 'SUPER' } });
  for (const [email, name, adminRole] of [['ops@armerd.com', 'Priya Nair', 'OPS'], ['support@armerd.com', 'Tom Becker', 'SUPPORT'], ['finance@armerd.com', 'Lena Fischer', 'FINANCE']]) {
    if (!(await db.user.findUnique({ where: { email } }))) await db.user.create({ data: { email, name, passwordHash: hash, isAdmin: true, adminRole } });
  }

  // ---- club currency: price each club in its country's currency (once) ----
  let converted = 0;
  for (const club of await db.club.findMany({ where: { country: { not: null } } })) {
    const m = markets[club.country];
    if (!m || club.currency !== 'USD' || m.currency === 'USD') continue;
    const rate = 1 / m.fxToUsd; // USD -> local
    const whole = m.currency === 'INR' ? 10 : 1;
    const local = (cents) => {
      const units = Math.max(whole, Math.round((cents / 100) * rate / whole) * whole);
      return units * 100 - (m.currency === 'INR' ? 0 : cents >= 1000 ? 1 : 0);
    };
    for (const v of await db.variant.findMany({ where: { clubId: club.id } })) {
      await db.variant.update({ where: { id: v.id }, data: { priceCents: local(v.priceCents), costCents: v.costCents != null ? local(v.costCents) : null } });
    }
    await db.club.update({ where: { id: club.id }, data: { currency: m.currency, shipFeeCents: local(club.shipFeeCents) } });
    converted++;
  }
  out.clubsConverted = converted;

  // ---- demo orders so finance and analytics have something to show ----
  const intl = await db.club.findMany({ where: { status: 'LIVE', country: { not: 'US' } } });
  const already = await db.order.count({ where: { clubId: { in: intl.map((c) => c.id) } } });
  if (already < 20 && intl.length) {
    const rand = rng(20261119);
    const people = [];
    for (const [code, names] of Object.entries({ US: ['Ava Collins', 'Ben Ortiz', 'Cara Lee'], IN: ['Aarav Shah', 'Diya Menon', 'Vikram Rao'], GB: ['Harry Cole', 'Isla Reid', 'Jack Moss'], AU: ['Mia Tran', 'Noah Pike', 'Zoe Hart'], CA: ['Liam Roy', 'Emma Zhao', 'Owen Park'] })) {
      for (const [i, name] of names.entries()) {
        const email = `demo.${code.toLowerCase()}${i + 1}@player.test`;
        people.push({ code, user: (await db.user.findUnique({ where: { email } })) || (await db.user.create({ data: { email, name, passwordHash: hash } })) });
      }
    }
    const clubs = [...intl, ...(await db.club.findMany({ where: { status: 'LIVE', country: 'US' } }))];
    let made = 0;
    for (let n = 0; n < 240; n++) {
      const club = clubs[Math.floor(rand() * clubs.length)];
      const stock = await stockFor(club.id);
      const locationId = await defaultLocationId(club.id);
      const vars = await db.variant.findMany({ where: { clubId: club.id, isService: false, product: { archived: false, sellOnline: true } }, select: { id: true } });
      const inStock = vars.filter((v) => (stock[v.id]?.byLocation?.[locationId] ?? 0) > 1);
      if (!inStock.length) continue;
      const lines = [];
      for (let k = 0, count = 1 + Math.floor(rand() * 3); k < count; k++) {
        const v = inStock[Math.floor(rand() * inStock.length)];
        if (!lines.some((l) => l.variantId === v.id)) lines.push({ variantId: v.id, qty: 1 });
      }
      const local = people.filter((p) => p.code === club.country);
      const person = (local.length ? local : people)[Math.floor(rand() * (local.length || people.length))].user;
      const pos = rand() < 0.15;
      const ship = !pos && rand() < 0.35;
      const age = Math.pow(rand(), 1.4) * 45; // days ago, skewed to recent
      const createdAt = new Date(Date.now() - age * 86400000 - rand() * 3600000);
      try {
        const order = await db.$transaction((tx) => createOrder(tx, {
          club, channel: pos ? 'POS' : 'ONLINE', fulfilment: pos ? 'IN_STORE' : ship ? 'SHIP' : 'PICKUP',
          paymentMethod: pos ? (rand() < 0.5 ? 'CASH' : 'CARD') : !ship && rand() < 0.12 ? 'PAY_AT_PICKUP' : 'CARD',
          membership: null, customer: pos ? null : person, customerName: pos ? 'Walk-in' : person.name, locationId,
          shipAddress: ship ? { line1: '12 Demo Street', city: club.city?.split(',')[0] || 'City', postcode: club.postcode, country: club.country } : undefined,
          lines, actorKind: pos ? 'STAFF' : 'PLAYER', actorName: pos ? 'Front desk' : person.name
        }), { timeout: 20000 });
        let status = order.status, paymentStatus = order.paymentStatus, refundedCents = 0;
        if (!pos) {
          const r = rand();
          if (age > 2) status = r < 0.07 ? 'CANCELLED' : 'COMPLETED';
          else status = r < 0.3 ? 'NEW' : r < 0.5 ? 'PICKING' : r < 0.65 ? 'READY' : 'COMPLETED';
          if (status === 'CANCELLED') { paymentStatus = 'REFUNDED'; refundedCents = order.totalCents; }
          else if (status === 'COMPLETED' && rand() < 0.05) { paymentStatus = 'PARTIALLY_REFUNDED'; refundedCents = Math.round(order.totalCents * 0.3); }
        }
        await db.order.update({ where: { id: order.id }, data: { createdAt, status, paymentStatus, refundedCents } });
        made++;
      } catch { /* an unlucky stock/limit clash: skip */ }
    }
    out.demoOrders = made;
  }

  // ---- weekly payouts: the last six full weeks (older ones paid, the latest pending) ----
  const weekly = (await db.payout.findMany({ select: { periodStart: true, periodEnd: true } })).some((p) => p.periodEnd - p.periodStart < 8 * 86400000);
  if (!weekly) {
    await db.payout.deleteMany({}); // payouts used to be monthly; they are weekly now
    let payouts = 0;
    const thisWeek = weekStart();
    const clubs = await db.club.findMany({ where: { status: 'LIVE' } });
    for (let w = 6; w >= 1; w--) {
      const start = new Date(thisWeek.getFullYear(), thisWeek.getMonth(), thisWeek.getDate() - 7 * w);
      const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
      for (const club of clubs) {
        const p = await computePeriod(club.id, start, end, db);
        if (!p.orders) continue;
        const latest = w === 1;
        await db.payout.create({ data: { clubId: club.id, periodStart: start, periodEnd: end, currency: club.currency, grossCents: p.grossCents, refundCents: p.refundCents, feeCents: p.feeCents, netCents: p.netCents, status: latest ? 'PENDING' : 'PAID', paidAt: latest ? null : new Date(end.getTime() + 2 * 86400000) } });
        payouts++;
      }
    }
    out.payouts = payouts;
  }

  // ---- demo street address, phone and opening hours for clubs that have none (fictional) ----
  const STREETS = { US: ['Court Street', 'Racquet Way', 'Main Avenue', 'Club Road'], IN: ['Sports Complex Road', 'Stadium Lane', 'MG Road', 'Club House Road'], GB: ['Racquet Lane', 'High Street', 'Park Road', 'Court Mews'], AU: ['Pavilion Street', 'George Street', 'Park Parade', 'Club Avenue'], CA: ['Court Avenue', 'King Street', 'Racquet Road', 'Rue du Club'] };
  const PHONE = { US: (n) => `(555) 010-${String(10000 + n).slice(1)}`, IN: (n) => `+91 80 5550 ${String(1000 + n).slice(1)}`, GB: (n) => `+44 20 7946 0${String(100 + n).slice(1)}`, AU: (n) => `+61 2 5550 ${String(1000 + n).slice(1)}`, CA: (n) => `+1 416 555 0${String(100 + n).slice(1)}` };
  let contacts = 0;
  for (const [i, club] of (await db.club.findMany({ where: { addressLine: null }, orderBy: { createdAt: 'asc' } })).entries()) {
    const cc = club.country || 'US';
    const street = (STREETS[cc] || STREETS.US)[i % 4];
    await db.club.update({ where: { id: club.id }, data: {
      addressLine: `${12 + ((i * 17) % 180)} ${street}, ${(club.city || '').split(',')[0]} ${club.postcode || ''}`.trim(),
      phone: (PHONE[cc] || PHONE.US)(i * 7 % 90 + 1),
      hours: 'Mon–Fri 9:00–20:00\nSat 9:00–18:00\nSun 10:00–16:00'
    } });
    contacts++;
  }
  out.clubContacts = contacts;

  // ---- each club's timezone (hours, closed days and delivery cut-off follow it) ----
  const TZ = { Everett: 'America/Los_Angeles', Bellevue: 'America/Los_Angeles', Tacoma: 'America/Los_Angeles', Austin: 'America/Chicago', Miami: 'America/New_York', Chicago: 'America/Chicago', Denver: 'America/Denver', Boston: 'America/New_York', Bengaluru: 'Asia/Kolkata', Mumbai: 'Asia/Kolkata', 'New Delhi': 'Asia/Kolkata', Hyderabad: 'Asia/Kolkata', Chennai: 'Asia/Kolkata', London: 'Europe/London', Manchester: 'Europe/London', Birmingham: 'Europe/London', Edinburgh: 'Europe/London', Bristol: 'Europe/London', Sydney: 'Australia/Sydney', Melbourne: 'Australia/Melbourne', Brisbane: 'Australia/Brisbane', Perth: 'Australia/Perth', Adelaide: 'Australia/Adelaide', Toronto: 'America/Toronto', Vancouver: 'America/Vancouver', 'Montréal': 'America/Toronto', Calgary: 'America/Edmonton', Ottawa: 'America/Toronto' };
  for (const club of await db.club.findMany({ where: { timezone: 'UTC' } })) {
    const tz = TZ[(club.city || '').split(',')[0].trim()];
    if (tz) await db.club.update({ where: { id: club.id }, data: { timezone: tz } });
  }

  // ---- a couple of disputes, catalogue requests and search logs ----
  if (!(await db.dispute.count())) {
    const some = await db.order.findMany({ where: { channel: 'ONLINE', paymentMethod: 'CARD', status: 'COMPLETED' }, take: 3, orderBy: { createdAt: 'desc' } });
    const reasons = ['Item not received', 'Card holder says charge not recognised', 'Item not as described'];
    for (const [i, o] of some.entries()) await db.dispute.create({ data: { clubId: o.clubId, orderId: o.id, amountCents: o.totalCents, reason: reasons[i], status: i === 0 ? 'OPEN' : i === 1 ? 'WON' : 'LOST', resolvedAt: i ? new Date() : null } });
  }
  if (!(await db.catalogRequest.count())) {
    const c = (await db.club.findMany({ where: { status: 'LIVE' }, take: 4, orderBy: { createdAt: 'desc' } }));
    const reqs = [['Yonex', 'Astrox 100 ZZ', 'Badminton', 'Badminton racquet', 'Popular with our juniors'], ['Wilson', 'Blade 104 v9', 'Tennis', 'Tennis racquet', null], ['Kookaburra', 'Ghost Pro 4.0 junior', 'Cricket', 'Cricket bat', 'Youth range'], ['Selkirk', 'Vanguard 2.0 Hybrid', 'Pickleball', 'Pickleball paddle', null]];
    for (const [i, r] of reqs.entries()) if (c[i]) await db.catalogRequest.create({ data: { clubId: c[i].id, brand: r[0], name: r[1], sport: r[2], category: r[3], notes: r[4] } });
  }
  if (!(await db.searchLog.count())) {
    const terms = [['yonex astrox', 1], ['wilson blade', 1], ['pickleball paddle', 1], ['padel racket', 1], ['kookaburra bat', 1], ['gel resolution', 1], ['table tennis rubber', 1], ['squash goggles', 1], ['head speed', 1], ['volleyball', 1], ['cricket pads', 1], ['yonex nanoflare', 1], ['dunlop fort', 0], ['li-ning axforce', 0], ['mizuno wave', 1], ['carlton racket', 0], ['badminton shoes', 1], ['golf clubs', 0], ['rugby ball', 0], ['hockey stick', 0], ['yonex astrox 100', 0], ['football boots', 1]];
    const rand = rng(77);
    const rows = [];
    for (let i = 0; i < 520; i++) { const [q, found] = terms[Math.floor(Math.pow(rand(), 1.3) * terms.length)]; rows.push({ q, country: ['US', 'IN', 'GB', 'AU', 'CA'][Math.floor(rand() * 5)], results: found ? 1 + Math.floor(rand() * 8) : 0, createdAt: new Date(Date.now() - rand() * 30 * 86400000) }); }
    await db.searchLog.createMany({ data: rows });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(await seedPlatform());
  await prisma.$disconnect();
}
