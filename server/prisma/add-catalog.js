// Brings an existing demo database up to date with templates + catalog.js without resetting it.
import { prisma } from '../src/lib/db.js';
import { move, defaultLocationId } from '../src/lib/stock.js';
import { LEVELS, EXTRA_PRODUCTS } from './catalog.js';
import { syncTaxonomy } from './seed-masters.js';

const club = await prisma.club.findFirst({ orderBy: { createdAt: 'asc' } });
if (!club) {
  console.log('No club found. Skip demo update.');
  process.exit(0);
}
const locationId = await defaultLocationId(club.id);
const tax = await syncTaxonomy(prisma);

let added = 0;
for (const [p, variants] of EXTRA_PRODUCTS) {
  if (await prisma.variant.findFirst({ where: { clubId: club.id, sku: variants[0].sku } })) continue;
  const tpl = tax.templateByKey.get(`${p.sport}|${p.category}`.toLowerCase());
  const created = await prisma.product.create({
    data: {
      clubId: club.id,
      name: p.name,
      model: p.model || p.name,
      brand: p.brand,
      sport: p.sport,
      category: p.category,
      templateId: tpl?.id || null,
      attributes: { ...p.attributes, ...(LEVELS[p.name] && { level: LEVELS[p.name] }) },
      allowStringing: !!p.allowStringing
    }
  });
  for (const v of variants) {
    const row = await prisma.variant.create({
      data: { clubId: club.id, productId: created.id, sku: v.sku, options: v.options, priceCents: v.price, costCents: Math.round(v.price * 0.6), reorderPoint: v.reorder ?? 2 }
    });
    if (v.qty) await move(prisma, { clubId: club.id, variantId: row.id, locationId, qty: v.qty, reason: 'RECEIVE', ref: 'Opening stock' });
  }
  added++;
}

console.log(`Added ${added} products.`);
await prisma.$disconnect();
