// Creates the international demo clubs from clubs-data.js, each LIVE with an owner login and a stocked
// pro shop built from the Armerd master catalogue. Safe to re-run: clubs that already exist are skipped.
//   npm --prefix server run db:clubs
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/db.js';
import { move } from '../src/lib/stock.js';
import { MASTER_CATALOG } from './masterCatalog.js';
import { CLUBS } from './clubs-data.js';

// Small seeded RNG so every run builds the same shelves.
function rng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const PER_SPORT = 14; // items stocked per sport
const slug = (t, n) => String(t).toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, n);

// Picks ~n items for a sport, round-robin across categories so a shelf has racquets, balls, shoes, apparel…
function pickItems(sport, n, rand) {
  const byCat = new Map();
  for (const i of MASTER_CATALOG.filter((x) => x.sport === sport)) {
    if (!byCat.has(i.category)) byCat.set(i.category, []);
    byCat.get(i.category).push(i);
  }
  const lists = [...byCat.values()].map((l) => l.map((v) => [rand(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1]));
  const out = [];
  for (let round = 0; out.length < n && round < 12; round++) for (const l of lists) if (l[round] && out.length < n) out.push(l[round]);
  return out;
}

const CUR = { US: 'USD', IN: 'INR', GB: 'GBP', AU: 'AUD', CA: 'CAD' };
const FX_FROM_INR = { INR: 1, USD: 0.012, GBP: 0.0094, AU: 0.0182, AUD: 0.0182, CAD: 0.0164 };

export async function seedClubs(db = prisma) {
  const hash = await bcrypt.hash('armerd123', 10);
  const templates = Object.fromEntries((await db.categoryTemplate.findMany()).map((t) => [t.name, t.id]));
  let made = 0, skipped = 0, products = 0;
  for (const [clubSlug, name, city, country, postcode, lat, lng, sports, taxRateBps, ownerName] of CLUBS) {
    if (await db.club.findUnique({ where: { slug: clubSlug } })) { skipped++; continue; }
    const rand = rng(clubSlug);
    const currency = CUR[country] || 'INR';
    const club = await db.club.create({ data: { slug: clubSlug, name, city, country, currency, postcode, lat, lng, sports, taxRateBps, status: 'LIVE', stripeAccountId: 'acct_mock_' + clubSlug, deliveryRadiusMi: 15, shipFeeCents: currency === 'INR' ? 4900 : 895 } });
    const loc = await db.location.create({ data: { clubId: club.id, name: 'Pro shop', isDefault: true } });
    const email = `owner@${clubSlug}.test`;
    const owner = (await db.user.findUnique({ where: { email } })) || (await db.user.create({ data: { email, name: ownerName, passwordHash: hash } }));
    await db.clubStaff.create({ data: { clubId: club.id, userId: owner.id, role: 'OWNER' } });

    let seq = 0;
    for (const sport of sports) {
      for (const item of pickItems(sport, PER_SPORT, rand)) {
        seq++;
        const factor = (0.94 + rand() * 0.16) * (FX_FROM_INR[currency] ?? 1); // each club sets its own price near the suggestion
        const step = currency === 'INR' ? 1000 : 100;
        const price = Math.max(step, Math.round((item.suggestedCents * factor) / step) * step - (currency !== 'INR' && item.suggestedCents >= 1000 ? 1 : 0));
        const product = await db.product.create({ data: {
          clubId: club.id, name: item.name, brand: item.brand, sport: item.sport, category: item.category, templateId: templates[item.category] || null,
          attributes: { ...(item.attributes || {}), ...(item.level && { level: item.level }) }, allowStringing: item.allowStringing, sellOnline: true
        } });
        products++;
        let stocked = false;
        for (let vi = 0; vi < item.variants.length; vi++) {
          if (vi > 0 && rand() < 0.2) continue; // not every size is on the shelf
          const qty = rand() < 0.2 ? 0 : 1 + Math.floor(rand() * 10);
          const v = await db.variant.create({ data: { clubId: club.id, productId: product.id, sku: `${slug(clubSlug, 4)}-${seq}-${vi + 1}`, options: item.variants[vi].options, priceCents: price, costCents: Math.round(price * 0.6), reorderPoint: 2 } });
          if (qty > 0) { await move(db, { clubId: club.id, variantId: v.id, locationId: loc.id, qty, reason: 'RECEIVE', ref: 'Opening stock' }); stocked = true; }
        }
        if (!stocked) { // make sure the item is actually on the shelf
          const first = await db.variant.findFirst({ where: { productId: product.id }, orderBy: { sku: 'asc' } });
          await move(db, { clubId: club.id, variantId: first.id, locationId: loc.id, qty: 3, reason: 'RECEIVE', ref: 'Opening stock' });
        }
      }
    }
    made++;
    console.log(`  ${country} ${city.padEnd(18)} ${name}`);
  }
  return { made, skipped, products };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(await seedClubs());
  await prisma.$disconnect();
}
