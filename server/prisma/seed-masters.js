// Fast idempotent sync for Level 1 Sports, Level 2 CategoryTemplates (with Level 3 spec schemas),
// and Level 3 Master CatalogItems across:
//   Badminton, Pickleball, Padel, Basketball, Table Tennis,
//   Squash, Tennis, Cricket, Football, Volleyball, Swimming, Cycling.
//   npm --prefix server run db:masters
import { pathToFileURL } from 'node:url';
import { prisma } from '../src/lib/db.js';
import { SPORTS, CATEGORY_TEMPLATES } from './templates.js';
import { MASTER_CATALOG } from './masterCatalog.js';

export async function syncTaxonomy(db = prisma) {
  const activeSportNames = new Set(SPORTS.map((s) => s.name));
  const sportByName = new Map();

  const existingSports = await db.sport.findMany({
    include: { _count: { select: { categories: true, catalogItems: true } } }
  });
  const sportBySlug = new Map(existingSports.map((s) => [s.slug, s]));

  for (const s of SPORTS) {
    const found = sportBySlug.get(s.slug);
    const row = found
      ? await db.sport.update({ where: { id: found.id }, data: { name: s.name, active: true, sortOrder: s.sortOrder } })
      : await db.sport.create({ data: { slug: s.slug, name: s.name, active: true, sortOrder: s.sortOrder } });
    sportByName.set(s.name, row);
  }

  const existingTemplates = await db.categoryTemplate.findMany({
    include: { _count: { select: { products: true, catalogItems: true, clubCategories: true } } }
  });
  const tplLookup = new Map();
  for (const et of existingTemplates) {
    tplLookup.set(`${et.sport}|${et.name}`.toLowerCase(), et);
    tplLookup.set(`${et.sport}|${et.slug}`.toLowerCase(), et);
  }

  const templateByKey = new Map();
  const validTemplateIds = new Set();

  for (const t of CATEGORY_TEMPLATES) {
    const sportRef = sportByName.get(t.sport);
    const data = {
      sportId: sportRef?.id || null,
      sport: t.sport,
      slug: t.slug,
      name: t.name,
      sortOrder: t.sortOrder,
      active: true,
      allowStringingDefault: !!t.allowStringingDefault,
      attributes: t.attributes,
      variantOptions: t.variantOptions
    };
    const found = tplLookup.get(`${t.sport}|${t.name}`.toLowerCase()) || tplLookup.get(`${t.sport}|${t.slug}`.toLowerCase());
    const row = found
      ? await db.categoryTemplate.update({ where: { id: found.id }, data })
      : await db.categoryTemplate.create({ data });
    templateByKey.set(`${t.sport}|${t.name}`.toLowerCase(), row);
    validTemplateIds.add(row.id);
  }

  const staleUnreferencedTplIds = [];
  const staleReferencedTplIds = [];
  for (const tpl of existingTemplates) {
    if (validTemplateIds.has(tpl.id)) continue;
    const refs = tpl._count.products + tpl._count.catalogItems + tpl._count.clubCategories;
    if (refs === 0) staleUnreferencedTplIds.push(tpl.id);
    else staleReferencedTplIds.push(tpl.id);
  }
  if (staleUnreferencedTplIds.length) {
    await db.categoryTemplate.deleteMany({ where: { id: { in: staleUnreferencedTplIds } } });
  }
  if (staleReferencedTplIds.length) {
    await db.categoryTemplate.updateMany({ where: { id: { in: staleReferencedTplIds } }, data: { active: false } });
  }

  const staleUnreferencedSportIds = [];
  const staleReferencedSportIds = [];
  for (const sp of existingSports) {
    if (activeSportNames.has(sp.name)) continue;
    if (sp._count.categories + sp._count.catalogItems === 0) staleUnreferencedSportIds.push(sp.id);
    else staleReferencedSportIds.push(sp.id);
  }
  if (staleUnreferencedSportIds.length) {
    await db.sport.deleteMany({ where: { id: { in: staleUnreferencedSportIds } } });
  }
  if (staleReferencedSportIds.length) {
    await db.sport.updateMany({ where: { id: { in: staleReferencedSportIds } }, data: { active: false } });
  }

  return {
    sports: SPORTS.length,
    templates: validTemplateIds.size,
    removedTemplates: staleUnreferencedTplIds.length,
    retiredTemplates: staleReferencedTplIds.length,
    sportByName,
    templateByKey
  };
}

export async function seedMasters(db = prisma) {
  const tax = await syncTaxonomy(db);
  const existingItems = await db.catalogItem.findMany({
    select: { id: true, key: true, _count: { select: { products: true } } }
  });
  const byKey = new Map(existingItems.map((e) => [e.key, e]));

  const toCreate = [];
  const toUpdate = [];
  const validKeys = new Set();

  for (const i of MASTER_CATALOG) {
    validKeys.add(i.key);
    const sportRef = tax.sportByName.get(i.sport);
    const tpl = tax.templateByKey.get(`${i.sport}|${i.category}`.toLowerCase());
    const data = {
      sportId: sportRef?.id || null,
      templateId: tpl?.id || null,
      sport: i.sport,
      category: i.category,
      brand: i.brand,
      name: i.name,
      model: i.model || i.name,
      level: i.level,
      suggestedCents: i.suggestedCents,
      variants: i.variants,
      attributes: i.attributes || {},
      allowStringing: !!i.allowStringing,
      active: true
    };
    const found = byKey.get(i.key);
    if (found) toUpdate.push({ id: found.id, data });
    else toCreate.push({ key: i.key, ...data });
  }

  if (toCreate.length) {
    await db.catalogItem.createMany({ data: toCreate, skipDuplicates: true });
  }
  for (let idx = 0; idx < toUpdate.length; idx += 15) {
    const chunk = toUpdate.slice(idx, idx + 15);
    await Promise.all(chunk.map(({ id, data }) => db.catalogItem.update({ where: { id }, data })));
  }

  const removeIds = [];
  const retireIds = [];
  for (const item of existingItems) {
    if (validKeys.has(item.key)) continue;
    if (item._count.products === 0) removeIds.push(item.id);
    else retireIds.push(item.id);
  }
  if (removeIds.length) {
    await db.catalogItem.deleteMany({ where: { id: { in: removeIds } } });
  }
  if (retireIds.length) {
    await db.catalogItem.updateMany({ where: { id: { in: retireIds } }, data: { active: false } });
  }

  const extraCleanup = await db.categoryTemplate.deleteMany({
    where: { active: false, products: { none: {} }, catalogItems: { none: {} }, clubCategories: { none: {} } }
  });

  return {
    sports: tax.sports,
    templates: tax.templates,
    removedTemplates: tax.removedTemplates + extraCleanup.count,
    created: toCreate.length,
    updated: toUpdate.length,
    removed: removeIds.length,
    retired: retireIds.length,
    total: MASTER_CATALOG.length
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(await seedMasters());
  await prisma.$disconnect();
}
