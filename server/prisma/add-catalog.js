// Brings an existing demo database up to date with catalog.js without resetting it:
// tags Riverside products with their level and adds any missing extra products.
import { prisma } from '../src/lib/db.js';
import { move, defaultLocationId } from '../src/lib/stock.js';
import { LEVELS, EXTRA_PRODUCTS, NEW_TEMPLATES } from './catalog.js';

const club = await prisma.club.findUnique({ where: { slug: 'riverside' } });
if (!club) {
  console.log('No Riverside club found. Run `npm run db:init` first.');
  process.exit(0);
}
const locationId = await defaultLocationId(club.id);
for (const [sport, name, attributes, variantOptions] of NEW_TEMPLATES) {
  if (!(await prisma.categoryTemplate.findFirst({ where: { name } }))) await prisma.categoryTemplate.create({ data: { sport, name, attributes, variantOptions } });
}
const templates = Object.fromEntries((await prisma.categoryTemplate.findMany()).map((t) => [t.name, t.id]));

let added = 0;
for (const [p, variants] of EXTRA_PRODUCTS) {
  if (await prisma.variant.findFirst({ where: { clubId: club.id, sku: variants[0].sku } })) continue;
  const created = await prisma.product.create({
    data: { clubId: club.id, name: p.name, brand: p.brand, sport: p.sport, category: p.category, templateId: templates[p.category], attributes: p.attributes, allowStringing: !!p.allowStringing }
  });
  for (const v of variants) {
    const row = await prisma.variant.create({
      data: { clubId: club.id, productId: created.id, sku: v.sku, options: v.options, priceCents: v.price, costCents: Math.round(v.price * 0.6), reorderPoint: v.reorder ?? 2 }
    });
    if (v.qty) await move(prisma, { clubId: club.id, variantId: row.id, locationId, qty: v.qty, reason: 'RECEIVE', ref: 'Opening stock' });
  }
  added++;
}

// The club sells every sport in the catalogue now.
const sports = [...new Set([...club.sports, ...EXTRA_PRODUCTS.map(([p]) => p.sport)])];
await prisma.club.update({ where: { id: club.id }, data: { sports } });

let tagged = 0;
for (const p of await prisma.product.findMany({ where: { clubId: club.id } })) {
  const level = LEVELS[p.name];
  if (!level || p.attributes?.level === level) continue;
  await prisma.product.update({ where: { id: p.id }, data: { attributes: { ...p.attributes, level } } });
  tagged++;
}

console.log(`Added ${added} products, tagged ${tagged} with a level.`);
await prisma.$disconnect();
