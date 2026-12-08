// Synchronizes Level 1 Sports, Level 2 CategoryTemplates (with Level 3 spec schemas),
// and Level 3 Master CatalogItems for Badminton & Pickleball.
// Idempotent: existing Club Products are never deleted; unreferenced non-Badminton/Pickleball
// templates & catalog items are cleaned up, and any referenced legacy rows are marked inactive.
//   npm --prefix server run db:masters
import { pathToFileURL } from 'node:url';
import { prisma } from '../src/lib/db.js';
import { SPORTS, CATEGORY_TEMPLATES } from './templates.js';
import { MASTER_CATALOG } from './masterCatalog.js';

export async function syncTaxonomy(db = prisma) {
  const activeSportNames = new Set(SPORTS.map((s) => s.name));
  const sportByName = new Map();

  for (const s of SPORTS) {
    const row = await db.sport.upsert({
      where: { slug: s.slug },
      update: { name: s.name, active: true, sortOrder: s.sortOrder },
      create: { slug: s.slug, name: s.name, active: true, sortOrder: s.sortOrder }
    });
    sportByName.set(s.name, row);
  }

  // Upsert the 17 Badminton & Pickleball Level-2 subcategory templates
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
    const existing = await db.categoryTemplate.findFirst({
      where: { sport: t.sport, OR: [{ name: t.name }, { slug: t.slug }] }
    });
    const row = existing
      ? await db.categoryTemplate.update({ where: { id: existing.id }, data })
      : await db.categoryTemplate.create({ data });
    templateByKey.set(`${t.sport}|${t.name}`.toLowerCase(), row);
    validTemplateIds.add(row.id);
  }

  // Clean up legacy / other-sport templates cleanly without breaking FKs
  const allTemplates = await db.categoryTemplate.findMany({
    select: {
      id: true,
      _count: { select: { products: true, catalogItems: true, clubCategories: true } }
    }
  });
  let retiredTemplates = 0, removedTemplates = 0;
  for (const tpl of allTemplates) {
    if (validTemplateIds.has(tpl.id)) continue;
    const refs = tpl._count.products + tpl._count.catalogItems + tpl._count.clubCategories;
    if (refs === 0) {
      await db.categoryTemplate.delete({ where: { id: tpl.id } });
      removedTemplates++;
    } else {
      await db.categoryTemplate.update({ where: { id: tpl.id }, data: { active: false } });
      retiredTemplates++;
    }
  }

  // Remove or deactivate non-Badminton/Pickleball sports
  const allSports = await db.sport.findMany({
    select: { id: true, name: true, _count: { select: { categories: true, catalogItems: true } } }
  });
  for (const sp of allSports) {
    if (activeSportNames.has(sp.name)) continue;
    if (sp._count.categories + sp._count.catalogItems === 0) {
      await db.sport.delete({ where: { id: sp.id } });
    } else {
      await db.sport.update({ where: { id: sp.id }, data: { active: false } });
    }
  }

  return { sports: SPORTS.length, templates: validTemplateIds.size, removedTemplates, retiredTemplates, sportByName, templateByKey };
}

export async function seedMasters(db = prisma) {
  const tax = await syncTaxonomy(db);
  let created = 0, updated = 0, removed = 0, retired = 0;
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
      allowStringing: i.allowStringing,
      active: true
    };
    const found = await db.catalogItem.findUnique({ where: { key: i.key } });
    if (found) { await db.catalogItem.update({ where: { key: i.key }, data }); updated++; }
    else { await db.catalogItem.create({ data: { key: i.key, ...data } }); created++; }
  }

  // Remove legacy / non-Badminton/Pickleball CatalogItems if unused; deactivate if stocked by any club
  const existing = await db.catalogItem.findMany({
    select: { id: true, key: true, _count: { select: { products: true } } }
  });
  for (const item of existing) {
    if (validKeys.has(item.key)) continue;
    if (item._count.products === 0) {
      await db.catalogItem.delete({ where: { id: item.id } });
      removed++;
    } else {
      await db.catalogItem.update({ where: { id: item.id }, data: { active: false } });
      retired++;
    }
  }

  // Re-run template cleanup now that stale CatalogItems have been removed
  const extraCleanup = await db.categoryTemplate.deleteMany({
    where: {
      active: false,
      products: { none: {} },
      catalogItems: { none: {} },
      clubCategories: { none: {} }
    }
  });

  return {
    sports: tax.sports,
    templates: tax.templates,
    removedTemplates: tax.removedTemplates + extraCleanup.count,
    created,
    updated,
    removed,
    retired,
    total: MASTER_CATALOG.length
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(await seedMasters());
  await prisma.$disconnect();
}
