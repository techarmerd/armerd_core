// Loads / refreshes the Armerd master catalogue. Safe to re-run: items are matched by key and
// updated in place, so clubs' own products are never touched.
//   npm --prefix server run db:masters
import { prisma } from '../src/lib/db.js';
import { MASTER_CATALOG } from './masterCatalog.js';

export async function seedMasters(db = prisma) {
  let created = 0, updated = 0;
  for (const i of MASTER_CATALOG) {
    const data = {
      sport: i.sport, category: i.category, brand: i.brand, name: i.name, level: i.level,
      suggestedCents: i.suggestedCents, variants: i.variants, attributes: i.attributes || {}, allowStringing: i.allowStringing
    };
    const found = await db.catalogItem.findUnique({ where: { key: i.key } });
    if (found) { await db.catalogItem.update({ where: { key: i.key }, data }); updated++; }
    else { await db.catalogItem.create({ data: { key: i.key, ...data } }); created++; }
  }
  return { created, updated, total: MASTER_CATALOG.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(await seedMasters());
  await prisma.$disconnect();
}
