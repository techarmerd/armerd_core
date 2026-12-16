import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, badRequest, notFound } from '../lib/http.js';
import { roles, isOwner, staffVenueLocationId } from '../lib/auth.js';
import { audit } from '../lib/audit.js';
import { stockFor, openOnlineQty, venueLocationIds, requireClubLocation, move, withStock } from '../lib/stock.js';
import { ALLOWED_SPORTS, categoryWhere, resolveProductLinks, ensureClubCategories } from '../lib/taxonomy.js';
import { getClubModules } from '../lib/features.js';

const r = Router({ mergeParams: true });
const manage = roles('OWNER', 'STAFF');
const ownerOnly = roles('OWNER');
// What the club pays for stock is owner-only.
const hideCost = (req, v) => { if (isOwner(req)) return v; const { costCents, ...rest } = v; return rest; };

const scopedLocId = (req) => {
  const staffLoc = staffVenueLocationId(req);
  if (staffLoc) return staffLoc;
  return isOwner(req) && req.query.locationId ? String(req.query.locationId) : null;
};

// ---------- Products ----------
r.get('/products', async (req, res) => {
  const { sport, category, channel, q, low, service } = req.query;
  const locId = scopedLocId(req);
  const where = { clubId: req.club.id, archived: false };
  if (service !== '1') where.NOT = { category: 'Service' };
  if (sport) where.sport = String(sport);
  if (category) where.AND = [...(where.AND || []), categoryWhere(category)];
  if (channel === 'pos') where.sellPos = true;
  if (channel === 'online') where.sellOnline = true;
  if (q) {
    where.OR = [
      { name: { contains: String(q), mode: 'insensitive' } },
      { brand: { contains: String(q), mode: 'insensitive' } },
      { model: { contains: String(q), mode: 'insensitive' } },
      { variants: { some: { OR: [{ sku: { contains: String(q), mode: 'insensitive' } }, { barcode: String(q) }] } } }
    ];
  }
  const [vLocs, products] = await Promise.all([
    locId ? Promise.resolve(null) : venueLocationIds(req.club.id),
    prisma.product.findMany({
      where,
      include: { variants: true, clubCategory: true, images: { orderBy: { position: 'asc' }, take: 1 } },
      orderBy: { name: 'asc' }
    })
  ]);
  const effectiveLoc = locId || (vLocs?.length ? vLocs : null);
  const [stock, open] = await Promise.all([
    stockFor(req.club.id, undefined, prisma, effectiveLoc),
    openOnlineQty(req.club.id, prisma, effectiveLoc)
  ]);
  let out = products.map((p) => {
    const variants = p.variants.map((v) => hideCost(req, { ...withStock(v, stock), openOnline: open[v.id] || 0 }));
    const goods = variants.filter((v) => !v.isService);
    const lowCount = goods.filter((v) => v.stock <= v.reorderPoint).length;
    return {
      ...p, variants,
      totalStock: goods.reduce((s, v) => s + v.stock, 0),
      openOnline: goods.reduce((s, v) => s + v.openOnline, 0),
      lowVariants: lowCount,
      status: goods.length && goods.every((v) => v.stock <= 0) ? 'OUT' : lowCount ? 'LOW' : 'OK'
    };
  });
  if (low === '1') out = out.filter((p) => p.status !== 'OK');
  res.json(out);
});

r.get('/products/:id', async (req, res) => {
  const locId = scopedLocId(req);
  const [p, vLocs] = await Promise.all([
    prisma.product.findFirst({ where: { id: req.params.id, clubId: req.club.id }, include: { variants: true, template: true, clubCategory: true, catalogItem: { select: { id: true, brand: true, name: true, category: true } }, images: { orderBy: { position: 'asc' } } } }),
    locId ? Promise.resolve(null) : venueLocationIds(req.club.id)
  ]);
  if (!p) throw notFound('Product not found');
  const effectiveLoc = locId || (vLocs?.length ? vLocs : null);
  const variantIds = p.variants.map((v) => v.id);
  const [stock, movements] = await Promise.all([
    stockFor(req.club.id, variantIds, prisma, effectiveLoc),
    prisma.stockMovement.findMany({
      where: {
        variantId: { in: variantIds },
        ...(Array.isArray(effectiveLoc) ? { locationId: { in: effectiveLoc } } : effectiveLoc ? { locationId: effectiveLoc } : {})
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: { variant: { select: { sku: true } }, location: { select: { name: true } } }
    })
  ]);
  res.json({ ...p, variants: p.variants.map((v) => hideCost(req, withStock(v, stock))), movements });
});

r.get('/products/:id/availability', async (req, res) => {
  const p = await prisma.product.findFirst({
    where: { id: req.params.id, clubId: req.club.id, archived: false },
    include: { variants: { where: { isService: false }, select: { id: true, sku: true, options: true, unit: true } } }
  });
  if (!p) throw notFound('Product not found');

  const variantFilter = req.query.variantId ? String(req.query.variantId) : null;
  const targetVariants = variantFilter ? p.variants.filter((v) => v.id === variantFilter) : p.variants;
  if (variantFilter && !targetVariants.length) throw notFound('Variant not found');

  const excludeLocId = staffVenueLocationId(req) || (isOwner(req) && req.query.excludeLocationId ? String(req.query.excludeLocationId) : null);
  const [venues, stock] = await Promise.all([
    prisma.venue.findMany({
      where: { clubId: req.club.id },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true, location: true, city: true, addressLine: true, phone: true, hours: true, locationId: true }
    }),
    targetVariants.length ? stockFor(req.club.id, targetVariants.map((v) => v.id), prisma) : Promise.resolve({})
  ]);

  const otherVenues = venues.filter((v) => v.locationId && v.locationId !== excludeLocId);
  const availableVenues = otherVenues
    .map((v) => {
      const varList = targetVariants
        .map((vr) => ({ id: vr.id, sku: vr.sku, options: vr.options, unit: vr.unit, qty: stock[vr.id]?.byLocation?.[v.locationId] ?? 0 }))
        .filter((vr) => vr.qty > 0);
      const qty = varList.reduce((s, vr) => s + vr.qty, 0);
      return qty > 0
        ? {
            id: v.id,
            name: v.name,
            location: v.location,
            city: v.city || req.club.city || null,
            addressLine: v.addressLine || null,
            phone: v.phone || null,
            hours: v.hours || null,
            locationId: v.locationId,
            qty,
            unit: targetVariants[0]?.unit || 'each',
            variants: varList
          }
        : null;
    })
    .filter(Boolean);

  res.json({
    productId: p.id,
    productName: p.brand ? `${p.brand} ${p.name}` : p.name,
    totalClubVenues: otherVenues.length,
    availableVenues
  });
});

const variantSchema = z.object({
  id: z.string().optional(),
  sku: z.string().trim().min(1, 'Every variant needs a SKU'),
  barcode: z.string().trim().optional().nullable(),
  options: z.record(z.string()).default({}),
  priceCents: z.number().int().min(0),
  costCents: z.number().int().min(0).optional().nullable(),
  reorderPoint: z.number().int().min(0).default(2),
  unit: z.enum(['each', 'm']).default('each'),
  initialStock: z.number().int().min(0).optional()
});

const productSchema = z.object({
  name: z.string().trim().min(2, 'Enter a product name'),
  brand: z.string().trim().optional().nullable(),
  model: z.string().trim().optional().nullable(),
  sport: z.string().min(1),
  category: z.string().min(1),
  templateId: z.string().optional().nullable(),
  clubCategoryId: z.string().optional().nullable(),
  catalogItemId: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  attributes: z.record(z.any()).default({}),
  sellPos: z.boolean().default(true),
  sellOnline: z.boolean().default(true),
  allowStringing: z.boolean().default(false),
  locationId: z.string().optional(),
  variants: z.array(variantSchema).min(1, 'Add at least one variant')
});

r.post('/products', manage, async (req, res) => {
  const body = parse(productSchema, req.body);
  const hasOpeningStock = body.variants.some((v) => (v.initialStock || 0) > 0);
  const locationId = hasOpeningStock
    ? await requireClubLocation(req.club.id, body.locationId, prisma, staffVenueLocationId(req))
    : null;
  const product = await prisma.$transaction(async (tx) => {
    const { variants: rawVariants, locationId: _loc, ...fields } = body;
    const links = await resolveProductLinks(tx, req.club.id, fields);
    const variants = isOwner(req) ? rawVariants : rawVariants.map(({ costCents, ...v }) => v);
    const p = await tx.product.create({
      data: { ...fields, ...links, model: fields.model || fields.name, clubId: req.club.id }
    });
    for (const { initialStock, id: _id, ...v } of variants) {
      const created = await tx.variant.create({ data: { ...v, clubId: req.club.id, productId: p.id } });
      if (initialStock) await move(tx, { clubId: req.club.id, variantId: created.id, locationId, qty: initialStock, reason: 'RECEIVE', ref: 'Opening stock', userId: req.user.id });
    }
    if (ALLOWED_SPORTS.includes(fields.sport) && !req.club.sports?.includes(fields.sport)) {
      await tx.club.update({ where: { id: req.club.id }, data: { sports: [...(req.club.sports || []), fields.sport] } });
      await ensureClubCategories(tx, req.club.id, [fields.sport]);
    }
    return p;
  });
  await audit(req, { clubId: req.club.id, action: 'product.created', target: product.name });
  res.status(201).json(product);
});

r.patch('/products/:id', manage, async (req, res) => {
  const body = parse(productSchema.partial(), req.body);
  const existing = await prisma.product.findFirst({ where: { id: req.params.id, clubId: req.club.id } });
  if (!existing) throw notFound('Product not found');
  const hasNewStock = (body.variants || []).some((v) => !v.id && (v.initialStock || 0) > 0);
  const locationId = hasNewStock
    ? await requireClubLocation(req.club.id, body.locationId, prisma, staffVenueLocationId(req))
    : null;
  await prisma.$transaction(async (tx) => {
    const { variants, locationId: _loc, ...fields } = body;
    const links =
      fields.sport || fields.category || fields.templateId !== undefined || fields.clubCategoryId !== undefined
        ? await resolveProductLinks(tx, req.club.id, {
            sport: fields.sport ?? existing.sport,
            category: fields.category ?? existing.category,
            templateId: fields.templateId !== undefined ? fields.templateId : existing.templateId,
            clubCategoryId: fields.clubCategoryId !== undefined ? fields.clubCategoryId : undefined
          })
        : {};
    await tx.product.update({ where: { id: existing.id }, data: { ...fields, ...links } });
    if (fields.sport && ALLOWED_SPORTS.includes(fields.sport) && !req.club.sports?.includes(fields.sport)) {
      await tx.club.update({ where: { id: req.club.id }, data: { sports: [...(req.club.sports || []), fields.sport] } });
      await ensureClubCategories(tx, req.club.id, [fields.sport]);
    }
    for (const { id, initialStock, ...vRaw } of variants || []) {
      const v = isOwner(req) ? vRaw : (({ costCents, ...rest }) => rest)(vRaw); // staff can't change costs
      if (id) {
        await tx.variant.updateMany({ where: { id, productId: existing.id }, data: v });
      } else {
        const created = await tx.variant.create({ data: { ...v, clubId: req.club.id, productId: existing.id } });
        if (initialStock) await move(tx, { clubId: req.club.id, variantId: created.id, locationId, qty: initialStock, reason: 'RECEIVE', ref: 'Opening stock', userId: req.user.id });
      }
    }
  });
  await audit(req, { clubId: req.club.id, action: 'product.updated', target: existing.name });
  res.json({ ok: true });
});

r.delete('/products/:id', ownerOnly, async (req, res) => {
  const p = await prisma.product.updateMany({ where: { id: req.params.id, clubId: req.club.id }, data: { archived: true } });
  if (!p.count) throw notFound('Product not found');
  await audit(req, { clubId: req.club.id, action: 'product.archived', target: req.params.id });
  res.json({ ok: true });
});

// ---------- Armerd master catalogue ----------
// Clubs search the shared catalogue and add an item to their shop with their own price and stock.
// Adding creates a normal Product + Variants + opening stock, so it goes live to players as soon as
// there is stock (see /api/store/products).
const itemKey = (brand, name) => `${brand || ''}|${name}`.toLowerCase();

r.get('/catalog', async (req, res) => {
  const { sport, category, brand, level, q } = req.query;
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const where = { active: true, sport: { in: ALLOWED_SPORTS } }; // items Armerd has retired can't be added
  if (sport) where.sport = String(sport);
  if (category) where.category = String(category);
  if (brand) where.brand = String(brand);
  if (level) where.level = String(level);
  if (q) {
    // Every word must match the name, model, brand or category, so "yonex astrox" finds Yonex Astrox 99 Pro.
    where.AND = String(q).trim().split(/\s+/).slice(0, 5).map((w) => ({ OR: [
      { name: { contains: w, mode: 'insensitive' } }, { model: { contains: w, mode: 'insensitive' } }, { brand: { contains: w, mode: 'insensitive' } }, { category: { contains: w, mode: 'insensitive' } }
    ] }));
  }
  const facetWhere = { active: true, ...(sport ? { sport: String(sport) } : { sport: { in: ALLOWED_SPORTS } }) };
  const [total, items, cats, brands, mine] = await Promise.all([
    prisma.catalogItem.count({ where }),
    prisma.catalogItem.findMany({ where, include: { template: true }, orderBy: [{ sport: 'asc' }, { category: 'asc' }, { brand: 'asc' }, { name: 'asc' }], skip: offset, take: limit }),
    prisma.catalogItem.findMany({ where: facetWhere, distinct: ['category'], select: { category: true }, orderBy: { category: 'asc' } }),
    prisma.catalogItem.findMany({ where: { ...facetWhere, ...(category && { category: String(category) }) }, distinct: ['brand'], select: { brand: true }, orderBy: { brand: 'asc' } }),
    prisma.product.findMany({ where: { clubId: req.club.id, archived: false }, select: { id: true, catalogItemId: true, brand: true, name: true } })
  ]);
  const haveById = new Map(mine.filter((p) => p.catalogItemId).map((p) => [p.catalogItemId, p.id]));
  const have = new Map(mine.map((p) => [itemKey(p.brand, p.name), p.id]));
  res.json({
    total, categories: cats.map((c) => c.category), brands: brands.map((b) => b.brand),
    items: items.map((i) => ({ ...i, productId: haveById.get(i.id) || have.get(itemKey(i.brand, i.name)) || null }))
  });
});

const catalogAdd = z.object({
  sellPos: z.boolean().default(true),
  sellOnline: z.boolean().default(true),
  locationId: z.string().optional(),
  variants: z.array(z.object({
    index: z.number().int().min(0),
    priceCents: z.number().int().min(1, 'Enter a price for every variant you add'),
    costCents: z.number().int().min(0).optional().nullable(),
    qty: z.number().int().min(0).max(100000).default(0),
    sku: z.string().trim().min(1).max(60).optional()
  })).min(1, 'Choose at least one variant to add')
});

r.post('/catalog/:itemId/add', manage, async (req, res) => {
  const body = parse(catalogAdd, req.body);
  const item = await prisma.catalogItem.findUnique({ where: { id: req.params.itemId } });
  if (!item || !item.active) throw notFound('That catalogue item is no longer available');
  const existing = await prisma.product.findFirst({
    where: {
      clubId: req.club.id,
      archived: false,
      OR: [
        { catalogItemId: item.id },
        { brand: { equals: item.brand, mode: 'insensitive' }, name: { equals: item.name, mode: 'insensitive' } }
      ]
    }
  });
  if (existing) throw badRequest(`${item.brand} ${item.name} is already in your shop. Update its stock from Inventory.`);
  const defs = Array.isArray(item.variants) ? item.variants : [];
  const seen = new Set();
  for (const v of body.variants) {
    if (!defs[v.index]) throw badRequest('Unknown variant');
    if (seen.has(v.index)) throw badRequest('A variant was listed twice');
    seen.add(v.index);
  }
  const taken = new Set((await prisma.variant.findMany({ where: { clubId: req.club.id }, select: { sku: true } })).map((v) => v.sku));
  const slug = (t, n) => String(t).toUpperCase().replace(/[^A-Z0-9]+/g, '').slice(0, n);
  const mkSku = (v) => {
    const base = [slug(item.brand, 3), slug(item.name, 8), ...Object.values(defs[v.index].options || {}).map((o) => slug(o, 6))].filter(Boolean).join('-');
    let sku = v.sku || base, n = 2;
    while (taken.has(sku)) sku = `${v.sku || base}-${n++}`;
    taken.add(sku);
    return sku;
  };
  const hasOpeningStock = body.variants.some((v) => v.qty > 0);
  const locationId = hasOpeningStock
    ? await requireClubLocation(req.club.id, body.locationId, prisma, staffVenueLocationId(req))
    : null;
  const product = await prisma.$transaction(async (tx) => {
    const links = await resolveProductLinks(tx, req.club.id, { sport: item.sport, category: item.category, templateId: item.templateId });
    const p = await tx.product.create({ data: {
      clubId: req.club.id, catalogItemId: item.id, name: item.name, model: item.model || item.name, brand: item.brand, sport: item.sport, category: item.category, ...links,
      description: item.description, attributes: { ...(item.attributes || {}), ...(item.level && { level: item.level }) },
      sellPos: body.sellPos, sellOnline: body.sellOnline, allowStringing: item.allowStringing
    } });
    for (const v of body.variants) {
      const row = await tx.variant.create({ data: {
        clubId: req.club.id, productId: p.id, sku: mkSku(v), options: defs[v.index].options || {},
        priceCents: v.priceCents, costCents: v.costCents ?? Math.round(v.priceCents * 0.6)
      } });
      if (v.qty > 0) await move(tx, { clubId: req.club.id, variantId: row.id, locationId, qty: v.qty, reason: 'RECEIVE', ref: 'Added from Armerd catalogue', userId: req.user.id });
    }
    // Selling a sport adds it to the club's sports, so the player store's sport filters include it.
    if (!req.club.sports?.includes(item.sport)) await tx.club.update({ where: { id: req.club.id }, data: { sports: [...(req.club.sports || []), item.sport] } });
    return p;
  }, { timeout: 15000 });
  await audit(req, { clubId: req.club.id, action: 'product.created', target: `${item.brand} ${item.name}`, data: { fromCatalogue: item.id } });
  res.status(201).json({ id: product.id });
});

// A club asking Armerd to add an item the catalogue doesn't have. Admins approve or reject under Catalogue → Requests.
r.get('/catalog-requests', async (req, res) => {
  res.json(await prisma.catalogRequest.findMany({ where: { clubId: req.club.id }, orderBy: { createdAt: 'desc' }, take: 50 }));
});
r.post('/catalog-requests', manage, async (req, res) => {
  const b = parse(z.object({ brand: z.string().trim().min(1, 'Enter the brand'), name: z.string().trim().min(2, 'Enter the product name'), sport: z.string().trim().min(2), category: z.string().trim().min(2), notes: z.string().trim().max(500).optional() }), req.body);
  const key = `${b.sport}|${b.brand}|${b.name}`.toLowerCase();
  if (await prisma.catalogItem.findUnique({ where: { key } })) throw badRequest('That item is already in the catalogue. Search for it and add it to your shop.');
  if (await prisma.catalogRequest.findFirst({ where: { clubId: req.club.id, status: 'PENDING', brand: { equals: b.brand, mode: 'insensitive' }, name: { equals: b.name, mode: 'insensitive' } } })) throw badRequest('You already asked for this item. Armerd will review it soon.');
  const row = await prisma.catalogRequest.create({ data: { ...b, clubId: req.club.id, requestedById: req.user.id } });
  await audit(req, { clubId: req.club.id, action: 'catalog.requested', target: `${b.brand} ${b.name}` });
  res.status(201).json(row);
});

// ---------- Import ----------
// Rows arrive already mapped by the browser: one row per variant.
const importRow = z.object({
  name: z.string().trim().min(1),
  brand: z.string().trim().optional().default(''),
  sport: z.string().trim().min(1),
  category: z.string().trim().min(1),
  sku: z.string().trim().min(1),
  barcode: z.string().trim().optional(),
  option1Name: z.string().trim().optional(),
  option1: z.string().trim().optional(),
  option2Name: z.string().trim().optional(),
  option2: z.string().trim().optional(),
  location: z.string().trim().optional(),
  price: z.coerce.number().min(0),
  cost: z.coerce.number().min(0).optional(),
  qty: z.coerce.number().int().min(0).default(0)
});

r.post('/products/import', ownerOnly, async (req, res) => {
  const { locationId: requestedLocId, rows } = parse(z.object({
    locationId: z.string().optional(),
    rows: z.array(importRow).min(1).max(5000)
  }), req.body);
  const needsDefaultLoc = rows.some((r) => (r.qty || 0) > 0 && !r.location);
  const targetLocationId = needsDefaultLoc
    ? await requireClubLocation(req.club.id, requestedLocId, prisma, staffVenueLocationId(req))
    : null;
  const clubLocations = await prisma.location.findMany({ where: { clubId: req.club.id }, select: { id: true, name: true } });
  const locByName = new Map(clubLocations.map((l) => [l.name.trim().toLowerCase(), l.id]));
  const groups = new Map();
  for (const row of rows) {
    if (row.location && !locByName.has(row.location.toLowerCase())) {
      throw badRequest(`Unknown venue/location "${row.location}" in CSV. Match a valid venue name or choose one in step 2.`);
    }
    const key = (row.brand + '|' + row.name).toLowerCase();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  const [existingVariants, existingProducts] = await Promise.all([
    prisma.variant.findMany({ where: { clubId: req.club.id }, select: { sku: true } }),
    prisma.product.findMany({ where: { clubId: req.club.id, archived: false }, select: { id: true, brand: true, name: true } })
  ]);
  const existingSkus = new Set(existingVariants.map((v) => v.sku));
  const productByKey = new Map(existingProducts.map((p) => [((p.brand || '') + '|' + p.name).toLowerCase(), p.id]));
  const importedSports = new Set();
  let created = 0, variants = 0, skipped = 0;
  await prisma.$transaction(async (tx) => {
    for (const [key, group] of groups.entries()) {
      const first = group[0];
      const fresh = group.filter((g) => !existingSkus.has(g.sku) && existingSkus.add(g.sku));
      skipped += group.length - fresh.length;
      if (!fresh.length) continue;
      let productId = productByKey.get(key);
      if (!productId) {
        const links = await resolveProductLinks(tx, req.club.id, { sport: first.sport, category: first.category });
        const p = await tx.product.create({ data: { clubId: req.club.id, name: first.name, model: first.name, brand: first.brand || null, sport: first.sport, category: first.category, ...links } });
        productId = p.id;
        productByKey.set(key, productId);
        created++;
      }
      if (ALLOWED_SPORTS.includes(first.sport)) importedSports.add(first.sport);
      for (const g of fresh) {
        const options = {};
        if (g.option1Name && g.option1) options[g.option1Name.toLowerCase()] = g.option1;
        if (g.option2Name && g.option2) options[g.option2Name.toLowerCase()] = g.option2;
        const v = await tx.variant.create({
          data: { clubId: req.club.id, productId, sku: g.sku, barcode: g.barcode || null, options, priceCents: Math.round(g.price * 100), costCents: g.cost != null ? Math.round(g.cost * 100) : null }
        });
        variants++;
        const destLocId = g.location ? locByName.get(g.location.toLowerCase()) : targetLocationId;
        if (g.qty) await move(tx, { clubId: req.club.id, variantId: v.id, locationId: destLocId, qty: g.qty, reason: 'RECEIVE', ref: 'Import', userId: req.user.id });
      }
    }
    const newSports = [...importedSports].filter((s) => !req.club.sports?.includes(s));
    if (newSports.length) {
      await tx.club.update({ where: { id: req.club.id }, data: { sports: [...(req.club.sports || []), ...newSports] } });
      await ensureClubCategories(tx, req.club.id, newSports);
    }
  }, { timeout: 120000 });
  await audit(req, { clubId: req.club.id, action: 'inventory.imported', data: { created, variants, skipped, locationId: targetLocationId } });
  res.json({ created, variants, skipped });
});

// ---------- Stock ----------
r.post('/stock/receive', manage, async (req, res) => {
  const body = parse(z.object({
    locationId: z.string().optional(),
    ref: z.string().trim().optional(),
    lines: z.array(z.object({ variantId: z.string(), qty: z.number().int().positive() })).min(1)
  }), req.body);
  const locationId = await requireClubLocation(req.club.id, body.locationId, prisma, staffVenueLocationId(req));
  const valid = await prisma.variant.count({ where: { clubId: req.club.id, id: { in: body.lines.map((l) => l.variantId) } } });
  if (valid !== new Set(body.lines.map((l) => l.variantId)).size) throw badRequest('Unknown variant in the delivery');
  await prisma.$transaction(body.lines.map((l) =>
    move(prisma, { clubId: req.club.id, variantId: l.variantId, locationId, qty: l.qty, reason: 'RECEIVE', ref: body.ref || 'Delivery', userId: req.user.id })));
  await audit(req, { clubId: req.club.id, action: 'stock.received', data: body });
  res.json({ ok: true });
});

// Set counted quantity (writes the difference) or apply a signed delta.
r.post('/stock/adjust', manage, async (req, res) => {
  const body = parse(z.object({
    variantId: z.string(),
    locationId: z.string().optional(),
    counted: z.number().int().min(0).optional(),
    delta: z.number().int().optional(),
    note: z.string().trim().optional()
  }).refine((b) => b.counted != null || b.delta != null, 'Give a counted quantity or a change'), req.body);
  const v = await prisma.variant.findFirst({ where: { id: body.variantId, clubId: req.club.id } });
  if (!v) throw notFound('Variant not found');
  const lockedLocId = staffVenueLocationId(req);
  const locationId = await requireClubLocation(req.club.id, body.locationId, prisma, lockedLocId);
  let qty = body.delta ?? 0;
  if (body.counted != null) {
    const [stock, mods, venueCount] = await Promise.all([
      stockFor(req.club.id, [v.id]),
      getClubModules(),
      prisma.venue.count({ where: { clubId: req.club.id } })
    ]);
    const current = (lockedLocId || mods.locations || venueCount > 0)
      ? (stock[v.id]?.byLocation?.[locationId] ?? 0)
      : (stock[v.id]?.total ?? 0);
    qty = body.counted - current;
  }
  if (qty === 0) return res.json({ ok: true, change: 0 });
  await move(prisma, { clubId: req.club.id, variantId: v.id, locationId, qty, reason: 'ADJUST', note: body.note, userId: req.user.id });
  await audit(req, { clubId: req.club.id, action: 'stock.adjusted', target: v.sku, data: { qty, note: body.note } });
  res.json({ ok: true, change: qty });
});

r.get('/stock/movements', async (req, res) => {
  const locId = scopedLocId(req);
  const where = { clubId: req.club.id, ...(locId ? { locationId: locId } : {}) };
  if (req.query.variantId) where.variantId = String(req.query.variantId);
  res.json(await prisma.stockMovement.findMany({
    where, orderBy: { createdAt: 'desc' }, take: 200,
    include: { variant: { select: { sku: true, product: { select: { name: true } } } }, location: { select: { name: true } } }
  }));
});

export default r;
