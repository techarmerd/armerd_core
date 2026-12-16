import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, notFound, badRequest, forbidden, HttpError } from '../lib/http.js';
import { requireAuth } from '../lib/auth.js';
import { stockFor, defaultLocationId, bestLocationId, withStock } from '../lib/stock.js';
import { milesBetween, geocodePostcode, reach, pickupRadiusMi, fmtDist, unitFor } from '../lib/geo.js';
import { createOrder, STRING_SKU } from '../lib/checkout.js';
import { orderInclude, presentOrder, event } from '../lib/orders.js';
import { returnNo, orderNo } from '../lib/money.js';
import { getDisabledMarkets, isClubMarketEnabled } from '../lib/markets.js';
import { notifyUser } from '../lib/notifyUser.js';
import { storeStatus } from '../lib/storeStatus.js';
import { alertClub } from '../lib/clubAlerts.js';
import { activeAutomaticPromos, productSale, bestPromotion, promoLabel } from '../lib/promos.js';
import { listOrders } from './player.js';
import { cancelability, playerInclude, playerOrder } from '../lib/orders.js';
import { getClubModules } from '../lib/features.js';
import { categoryWhere } from '../lib/taxonomy.js';

// Player levels, in the order the shop shows them. Stored per product as attributes.level.
const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Pro', 'All levels'];

// ================= Public store: /api/store =================
export const store = Router();

const publicClub = (c) => ({ acceptingOrders: c.onlineOrders, returnInstructions: c.returnInstructions, addressLine: c.addressLine, phone: c.phone, hours: c.hours, currency: c.currency, country: c.country, postcode: c.postcode, deliveryRadiusMi: c.deliveryRadiusMi, id: c.id, slug: c.slug, name: c.name, city: c.city, sports: c.sports, returnWindowDays: c.returnWindowDays, shipFeeCents: c.shipFeeCents, taxRateBps: c.taxRateBps });

async function liveClub(slug) {
  const club = await prisma.club.findUnique({ where: { slug } });
  if (!club || club.status !== 'LIVE' || !isClubMarketEnabled(club, await getDisabledMarkets())) throw notFound('This store is not open');
  return club;
}

// Shown stock and pickup reach PICKUP_RADIUS_MI; same-day delivery is tighter (each club's deliveryRadiusMi).
// See reach() in lib/geo.js. The shop needs a location: with none, it lists nothing.
const BROWSE_RADIUS_MI = (c) => pickupRadiusMi(c.country);
const latlng = (q) => {
  const lat = q.lat !== undefined && q.lat !== '' ? Number(q.lat) : NaN;
  const lng = q.lng !== undefined && q.lng !== '' ? Number(q.lng) : NaN;
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
};

// Turns a pincode into coordinates for the shop's location picker. Must stay above /:slug.
store.get('/locate', async (req, res) => {
  const loc = await geocodePostcode(req.query.country, req.query.postcode);
  if (!loc) throw notFound("We couldn't find that pincode. Check it and the country.");
  res.json(loc);
});

store.get('/clubs', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const city = String(req.query.city || '').trim().toLowerCase();
  const where = { status: 'LIVE' };
  if (q) where.OR = [{ name: { contains: q, mode: 'insensitive' } }, { city: { contains: q, mode: 'insensitive' } }];
  const off = await getDisabledMarkets();
  const clubs = (await prisma.club.findMany({ where, orderBy: { name: 'asc' }, take: 100 })).filter((c) => isClubMarketEnabled(c, off) && (!city || (c.city || '').trim().toLowerCase() === city));
  const at = latlng(req.query);
  const out = clubs.map((c) => {
    const r = at ? reach(c, at.lat, at.lng) : null;
    return { ...publicClub(c), ...(r && { distanceMi: r.distanceMi, orderable: r.pickupOk, sameDay: r.deliveryOk }) };
  });
  if (at) out.sort((a, b) => (a.distanceMi ?? Infinity) - (b.distanceMi ?? Infinity));
  res.json(out);
});

// In-stock products across every live club, for the public website. Must stay above /:slug.
store.get('/showcase', async (_req, res) => {
  const off = await getDisabledMarkets();
  const clubs = (await prisma.club.findMany({ where: { status: 'LIVE', onlineOrders: true } })).filter((c) => isClubMarketEnabled(c, off));
  const products = [];
  for (const club of clubs) {
    const rows = await prisma.product.findMany({ where: { clubId: club.id, archived: false, sellOnline: true, NOT: { category: 'Service' } }, include: { variants: true } });
    const stock = await stockFor(club.id);
    for (const p of rows) {
      const variants = p.variants.filter((v) => !v.isService).map((v) => withStock(v, stock));
      const inStock = variants.reduce((s, v) => s + Math.max(v.stock, 0), 0);
      if (!variants.length || inStock <= 0) continue;
      products.push({
        id: p.id, name: p.name, brand: p.brand, model: p.model, sport: p.sport, category: p.category,
        level: p.attributes?.level || null, attributes: p.attributes, allowStringing: p.allowStringing,
        fromCents: Math.min(...variants.map((v) => v.priceCents)), currency: club.currency, inStock,
        club: { slug: club.slug, name: club.name, city: club.city, country: club.country }
      });
    }
  }
  products.sort((a, b) => a.sport.localeCompare(b.sport) || (a.currency === 'INR' ? -1 : 1) - (b.currency === 'INR' ? -1 : 1) || b.fromCents - a.fromCents);
  res.json({ clubCount: clubs.length, products });
});

// Cross-club product feed for a signed-in player: everything Armerd sells, not grouped by club.
// Which club fulfils an order is decided at checkout, not while browsing. Must stay above /:slug.
store.get('/products', async (req, res) => {
  const { sport, category, q } = req.query;
  const limit = Math.min(Math.max(Number(req.query.limit) || 24, 1), 60);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const { brand, sort, level } = req.query;
  const at = latlng(req.query);
  const located = !!at;
  const lat = at?.lat ?? null, lng = at?.lng ?? null;
  // No location, no shop: we only show stock a player could actually order.
  if (!located) return res.json({ total: 0, located: false, needsLocation: true, clubsNearby: 0, nearest: null, categories: [], sports: [], brands: [], levels: [], priceMinCents: 0, priceMaxCents: 0, products: [] });
  const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
  const off = await getDisabledMarkets();
  const allClubs = (await prisma.club.findMany({ where: { status: 'LIVE' } })).filter((c) => isClubMarketEnabled(c, off) && c.onlineOrders);
  // With a location, only clubs within browsing reach are shown, each tagged with its distance.
  const dist = (c) => (located ? milesBetween(lat, lng, c.lat, c.lng) : null);
  const clubs = located ? allClubs.filter((c) => { const d = dist(c); return d != null && d <= BROWSE_RADIUS_MI(c); }) : allClubs;
  const nearest = located ? allClubs.map((c) => ({ name: c.name, city: c.city, country: c.country, distanceMi: dist(c) })).filter((c) => c.distanceMi != null).sort((a, b) => a.distanceMi - b.distanceMi)[0] || null : null;
  const groups = new Map();
  for (const club of clubs) {
    const distanceMi = dist(club);
    const sameDay = distanceMi != null && distanceMi <= club.deliveryRadiusMi;
    const where = { clubId: club.id, archived: false, sellOnline: true, NOT: { category: 'Service' } };
    if (sport) where.sport = String(sport);
    if (category) where.AND = [...(where.AND || []), categoryWhere(category)];
    if (q) where.OR = [{ name: { contains: String(q), mode: 'insensitive' } }, { model: { contains: String(q), mode: 'insensitive' } }, { brand: { contains: String(q), mode: 'insensitive' } }];
    const rows = await prisma.product.findMany({ where, include: { variants: true, images: { orderBy: { position: 'asc' }, take: 1 } } });
    const stock = await stockFor(club.id);
    const promos = await activeAutomaticPromos(club.id);
    for (const p of rows) {
      const variants = p.variants.filter((v) => !v.isService).map((v) => withStock(v, stock));
      const inStock = variants.reduce((s, v) => s + Math.max(v.stock, 0), 0);
      if (!variants.length || inStock <= 0) continue;
      // The same item (brand + name) stocked by several clubs is ONE listing with a club count;
      // the link points at the club holding the most stock.
      const fromCents = Math.min(...variants.map((v) => v.priceCents));
      const key = `${(p.brand || '').toLowerCase()}|${p.name.toLowerCase()}|${club.currency}`;
      const g = groups.get(key);
      if (!g) {
        groups.set(key, {
          id: p.id, name: p.name, brand: p.brand, model: p.model, sport: p.sport, category: p.category,
          level: p.attributes?.level || null, attributes: p.attributes, allowStringing: p.allowStringing,
          fromCents, inStock, clubCount: 1, bestStock: inStock, distanceMi, sameDay, currency: club.currency,
          image: p.images[0]?.url || null, sale: productSale(promos, p),
          club: { slug: club.slug, name: club.name, city: club.city, country: club.country }
        });
      } else {
        g.clubCount += 1; g.inStock += inStock;
        // Point at the closest club when we know where the player is, otherwise the best-stocked,
        // and show THAT club's price/sale/availability so the card matches its ProductPage.
        const closer = located ? distanceMi != null && (g.distanceMi == null || distanceMi < g.distanceMi) : inStock > g.bestStock;
        if (inStock > g.bestStock) g.bestStock = inStock;
        if (closer) {
          g.id = p.id; g.distanceMi = distanceMi; g.sameDay = sameDay;
          g.fromCents = fromCents; g.currency = club.currency; g.sale = productSale(promos, p);
          if (p.images[0]?.url) g.image = p.images[0].url;
          g.club = { slug: club.slug, name: club.name, city: club.city, country: club.country };
        }
      }
    }
  }
  // Facets are computed before the brand/price filters so the sidebar stays usable.
  const base = [...groups.values()];
  const facets = {
    categories: [...new Set(base.map((p) => p.category))].sort(),
    sports: [...new Set(base.map((p) => p.sport))].sort(),
    brands: [...new Set(base.map((p) => p.brand).filter(Boolean))].sort(),
    levels: LEVELS.filter((l) => base.some((p) => p.level === l)),
    priceMinCents: base.length ? Math.min(...base.map((p) => p.fromCents)) : 0,
    priceMaxCents: base.length ? Math.max(...base.map((p) => p.fromCents)) : 0
  };
  let all = base;
  if (brand) all = all.filter((p) => (p.brand || '').toLowerCase() === String(brand).toLowerCase());
  if (level) all = all.filter((p) => p.level === String(level));
  if (minPrice != null) all = all.filter((p) => p.fromCents >= minPrice);
  if (maxPrice != null) all = all.filter((p) => p.fromCents <= maxPrice);
  const sorters = {
    price_asc: (a, b) => a.fromCents - b.fromCents,
    price_desc: (a, b) => b.fromCents - a.fromCents,
    stock: (a, b) => b.inStock - a.inStock,
    name: (a, b) => a.name.localeCompare(b.name),
    nearest: (a, b) => (a.distanceMi ?? 1e9) - (b.distanceMi ?? 1e9) || a.name.localeCompare(b.name)
  };
  all.sort(sorters[sort] || (located ? sorters.nearest : (a, b) => a.name.localeCompare(b.name)));
  // Remember what people search for (first page only), so admins can see demand and gaps in stock.
  if (q && offset === 0 && String(q).trim().length >= 2) {
    prisma.searchLog.create({ data: { q: String(q).trim().toLowerCase().slice(0, 80), country: String(req.query.country || '').slice(0, 2).toUpperCase() || null, results: all.length } }).catch(() => {});
  }
  res.json({ total: all.length, located, clubsNearby: clubs.length, nearest, ...facets, products: all.slice(offset, offset + limit).map(({ bestStock, ...p }) => p) });
});

// Live per-variant stock at this club, keyed by variantId. The cart uses this to tell whether
// same-day pickup is really possible right now, versus falling back to next-day pickup or ship.
store.post('/:slug/availability', async (req, res) => {
  const club = await liveClub(req.params.slug);
  const variantIds = Array.isArray(req.body?.variantIds) ? [...new Set(req.body.variantIds.map(String))].slice(0, 50) : [];
  const [stock, pickupLocationId, mods] = await Promise.all([
    stockFor(club.id, variantIds),
    defaultLocationId(club.id),
    getClubModules()
  ]);
  res.json({
    pickupLocationId,
    stock: Object.fromEntries(variantIds.map((id) => [id, {
      atPickup: mods.locations ? (stock[id]?.byLocation?.[pickupLocationId] ?? 0) : (stock[id]?.total ?? 0),
      total: stock[id]?.total ?? 0
    }]))
  });
});

// Which clubs a specific item (matched by brand + name) can be picked up from, ranked by the
// player's saved frequent clubs first, or by distance if they haven't set any. Public — the
// product page needs this for guests too — but personalises itself when a token is present.
// Must stay above /:slug.
store.get('/pickup-options', async (req, res) => {
  const name = String(req.query.name || '').trim();
  const brand = String(req.query.brand || '').trim();
  if (!name) throw badRequest('Missing item name');
  const at = latlng(req.query);
  const lat = at?.lat ?? null, lng = at?.lng ?? null;
  if (!at) return res.json({ usingFavorites: false, needsLocation: true, options: [] });

  const off = await getDisabledMarkets();
  const clubs = (await prisma.club.findMany({ where: { status: 'LIVE' } })).filter((c) => isClubMarketEnabled(c, off) && c.onlineOrders && reach(c, lat, lng).pickupOk);
  const byClub = Object.fromEntries(clubs.map((c) => [c.id, c]));
  const rows = await prisma.product.findMany({
    where: {
      clubId: { in: clubs.map((c) => c.id) }, archived: false, sellOnline: true,
      name: { equals: name, mode: 'insensitive' },
      ...(brand && { brand: { equals: brand, mode: 'insensitive' } })
    },
    include: { variants: true }
  });

  const mods = await getClubModules();
  let options = [];
  for (const p of rows) {
    const club = byClub[p.clubId];
    if (!club) continue;
    const stock = await stockFor(club.id);
    const pickupLocationId = await defaultLocationId(club.id);
    const atPickup = p.variants.filter((v) => !v.isService).reduce((s, v) => s + Math.max(mods.locations ? (stock[v.id]?.byLocation?.[pickupLocationId] ?? 0) : (stock[v.id]?.total ?? 0), 0), 0);
    options.push({ club: { slug: club.slug, name: club.name, city: club.city, country: club.country }, productId: p.id, atPickup, distanceMi: milesBetween(lat, lng, club.lat, club.lng) });
  }

  let favoriteSlugs = [];
  if (req.user) {
    const favs = await prisma.membership.findMany({ where: { userId: req.user.id, isFavorite: true }, select: { club: { select: { slug: true } } } });
    favoriteSlugs = favs.map((f) => f.club.slug);
  }
  const usingFavorites = favoriteSlugs.length > 0 && options.some((o) => favoriteSlugs.includes(o.club.slug));
  if (usingFavorites) options = options.filter((o) => favoriteSlugs.includes(o.club.slug));
  else if (lat != null && lng != null) options.sort((a, b) => (a.distanceMi ?? Infinity) - (b.distanceMi ?? Infinity));
  else options.sort((a, b) => b.atPickup - a.atPickup);

  res.json({ usingFavorites, options: options.slice(0, 8) });
});

// Can this player order from this club, and how? Used by the product page, store page and cart.
store.get('/:slug/reach', async (req, res) => {
  const club = await liveClub(req.params.slug);
  const at = latlng(req.query);
  if (!at) return res.json({ located: false, pickupOk: false, deliveryOk: false });
  const status = await storeStatus(club);
  const rc = reach(club, at.lat, at.lng);
  res.json({ located: true, country: club.country, unit: unitFor(club.country), ...rc, inRange: rc.pickupOk, status, pickupOk: rc.pickupOk && status.pickup, deliveryOk: rc.deliveryOk && status.delivery });
});

store.get('/:slug', async (req, res) => {
  const club = await liveClub(req.params.slug);
  const { sport, category, q } = req.query;
  const where = { clubId: club.id, archived: false, sellOnline: true };
  if (sport) where.sport = String(sport);
  if (category) where.category = String(category);
  if (q) where.OR = [{ name: { contains: String(q), mode: 'insensitive' } }, { model: { contains: String(q), mode: 'insensitive' } }, { brand: { contains: String(q), mode: 'insensitive' } }];
  const products = await prisma.product.findMany({ where, include: { variants: true, images: { orderBy: { position: 'asc' }, take: 1 } }, orderBy: { name: 'asc' } });
  const stock = await stockFor(club.id);
  const promos = await activeAutomaticPromos(club.id);
  const stringSvc = await prisma.variant.findFirst({ where: { clubId: club.id, sku: STRING_SKU } });
  const categories = [...new Set(products.map((p) => p.category))].sort();
  res.json({
    club: publicClub(club), status: await storeStatus(club),
    stringingPriceCents: stringSvc?.priceCents ?? null,
    categories,
    products: products.map((p) => {
      const variants = p.variants.filter((v) => !v.isService).map((v) => withStock(v, stock));
      const prices = variants.map((v) => v.priceCents);
      return {
        id: p.id, name: p.name, brand: p.brand, model: p.model, sport: p.sport, category: p.category, attributes: p.attributes, allowStringing: p.allowStringing,
        fromCents: prices.length ? Math.min(...prices) : 0, image: p.images[0]?.url || null, sale: productSale(promos, p),
        inStock: variants.reduce((s, v) => s + Math.max(v.stock, 0), 0),
        options: variantOptionValues(variants)
      };
    })
  });
});

function variantOptionValues(variants) {
  const out = {};
  for (const v of variants) for (const [k, val] of Object.entries(v.options || {})) (out[k] ||= new Set()).add(val);
  return Object.fromEntries(Object.entries(out).map(([k, s]) => [k, [...s]]));
}

store.get('/:slug/products/:id', async (req, res) => {
  const club = await liveClub(req.params.slug);
  const p = await prisma.product.findFirst({ where: { id: req.params.id, clubId: club.id, archived: false, sellOnline: true }, include: { variants: true, template: true, images: { orderBy: { position: 'asc' } } } });
  if (!p) throw notFound('Product not found');
  const variants = p.variants.filter((v) => !v.isService);
  const stock = await stockFor(club.id, variants.map((v) => v.id));
  const strings = p.allowStringing
    ? await prisma.product.findMany({ where: { clubId: club.id, archived: false, category: { contains: 'String', mode: 'insensitive' } }, include: { variants: true } })
    : [];
  const strStock = strings.length ? await stockFor(club.id, strings.flatMap((s) => s.variants.map((v) => v.id))) : {};
  const stringSvc = await prisma.variant.findFirst({ where: { clubId: club.id, sku: STRING_SKU } });
  res.json({
    club: publicClub(club), status: await storeStatus(club), sale: productSale(await activeAutomaticPromos(club.id), p),
    product: { ...p, variants: variants.map((v) => ({ ...withStock(v, stock), stockByLocation: undefined, costCents: undefined })) },
    optionNames: Object.keys(variantOptionValues(variants)),
    stringingPriceCents: stringSvc?.priceCents ?? null,
    strings: strings.flatMap((s) => s.variants
      .filter((v) => (v.unit === 'm' || v.unit === 'each') && (strStock[v.id]?.total ?? 0) >= (v.unit === 'm' ? 10 : 1))
      .map((v) => ({
        id: v.id, unit: v.unit, stock: strStock[v.id]?.total ?? 0,
        name: s.name + (Object.values(v.options || {}).length ? ' · ' + Object.values(v.options).join(' ') : '')
      })))
  });
});

// Link to a club: either match an existing membership (member number + last name) or join as a guest.
store.post('/:slug/join', requireAuth, async (req, res) => {
  const club = await liveClub(req.params.slug);
  const b = parse(z.object({ memberNo: z.string().trim().optional(), lastName: z.string().trim().optional() }), req.body || {});
  const existing = await prisma.membership.findUnique({ where: { clubId_userId: { clubId: club.id, userId: req.user.id } } });

  if (b.memberNo) {
    if (!(await getClubModules()).members) throw forbidden('Members & billing is currently locked.');
    const m = await prisma.membership.findUnique({ where: { clubId_memberNo: { clubId: club.id, memberNo: b.memberNo } } });
    const last = (b.lastName || '').toLowerCase();
    if (!m || !last || !m.name.toLowerCase().endsWith(last)) throw badRequest('We could not match that membership number and last name');
    if (m.userId && m.userId !== req.user.id) throw new HttpError(409, 'That membership is already linked to another account. Ask the pro shop to help.');
    if (existing && existing.id !== m.id) {
      if (existing.balanceCents !== 0) throw badRequest('Settle your guest balance before linking a membership');
      await prisma.order.updateMany({ where: { membershipId: existing.id }, data: { membershipId: m.id } });
      await prisma.membership.delete({ where: { id: existing.id } });
    }
    const linked = await prisma.membership.update({ where: { id: m.id }, data: { userId: req.user.id, email: m.email || req.user.email } });
    return res.json(linked);
  }
  if (existing) return res.json(existing);
  const guest = await prisma.membership.create({ data: { clubId: club.id, userId: req.user.id, name: req.user.name, email: req.user.email, isMember: false, limitCents: 0 } });
  res.status(201).json(guest);
});

const checkoutSchema = z.object({
  fulfilment: z.enum(['PICKUP', 'SHIP']),
  paymentMethod: z.enum(['CARD', 'ACCOUNT', 'PAY_AT_PICKUP']),
  shipAddress: z.object({ line1: z.string().min(3), city: z.string().min(2), postcode: z.string().min(3), country: z.string().length(2, 'Choose the delivery country') }).optional(),
  // Where the player is (their chosen pincode or current location). Required: pickup is only allowed near it.
  location: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }, { required_error: 'Set your location to check out' }),
  // Sources from whichever club location has stock, instead of just the front desk. Used for
  // deliveries, and for a pickup order the player has explicitly accepted as "ready tomorrow"
  // rather than today, once the desk itself is short.
  promoCode: z.string().trim().max(30).optional(),
  anyLocation: z.boolean().optional(),
  useStoreCredit: z.boolean().optional(),
  pickupEta: z.enum(['TODAY', 'NEXT_DAY']).optional(),
  lines: z.array(z.object({
    variantId: z.string(),
    qty: z.number().int().positive().max(20),
    stringing: z.object({ stringName: z.string().min(2), tension: z.string().min(1), stringVariantId: z.string().optional() }).optional()
  })).min(1, 'Your cart is empty')
}).refine((b) => b.fulfilment !== 'SHIP' || b.shipAddress, 'Add a shipping address');

store.post('/:slug/checkout', requireAuth, async (req, res) => {
  const club = await liveClub(req.params.slug);
  const b = parse(checkoutSchema, req.body);
  const mods = await getClubModules();
  if (b.paymentMethod === 'ACCOUNT' && !mods.members) throw forbidden('Members & billing is currently locked.');
  // The club's own controls: paused shop, pickup or delivery switched off, closed today, past the cut-off.
  const status = await storeStatus(club);
  if (!status.accepting) throw badRequest(status.pauseNote || `${club.name} isn't taking online orders right now.`);
  if (b.fulfilment === 'PICKUP' && !status.pickup) throw badRequest(`${club.name} isn't offering pickup right now.`);
  if (b.fulfilment === 'SHIP' && !status.delivery) throw badRequest(status.deliveryReason || `${club.name} isn't offering delivery right now.`);
  // Orders never cross countries or distance. Checked here, on the server, whatever the browser shows.
  if (club.lat == null || club.lng == null) throw badRequest(`${club.name} hasn't set its location yet, so it can't take online orders.`);
  const near = reach(club, b.location.lat, b.location.lng);
  if (b.fulfilment === 'PICKUP' && !near.pickupOk) {
    throw badRequest(`${club.name} is about ${fmtDist(near.distanceMi, club.country)} from you. Free pickup is only available within ${fmtDist(pickupRadiusMi(club.country), club.country)}. Choose a club near you.`);
  }
  let shipTo = null;
  if (b.fulfilment === 'SHIP') {
    // Same-day delivery needs a verified address in the club's own country, inside its delivery radius.
    const to = shipTo = await geocodePostcode(b.shipAddress.country, b.shipAddress.postcode);
    if (!to) throw badRequest("We couldn't verify that delivery address. Check the pincode and country, or choose pickup.");
    if (club.country && to.country !== club.country) throw badRequest(`${club.name} only delivers within its own country. Choose a club in your country.`);
    const mi = milesBetween(to.lat, to.lng, club.lat, club.lng);
    if (mi == null || mi > club.deliveryRadiusMi) throw badRequest(`${club.name} delivers same-day within ${fmtDist(club.deliveryRadiusMi, club.country)}. That address is about ${fmtDist(mi ?? 0, club.country)} away. Choose free pickup instead.`);
  }
  const needed = {};
  for (const l of b.lines) needed[l.variantId] = (needed[l.variantId] || 0) + l.qty;
  const locationId = mods.locations && b.anyLocation ? await bestLocationId(club.id, needed) : await defaultLocationId(club.id);
  const order = await prisma.$transaction(async (tx) => {
    // Acquire the club lock before creating a guest membership so concurrent first-time checkouts don't race on (clubId, userId).
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${club.id}))`;
    let membership = await tx.membership.findUnique({ where: { clubId_userId: { clubId: club.id, userId: req.user.id } } });
    if (!membership) {
      membership = await tx.membership.create({ data: { clubId: club.id, userId: req.user.id, name: req.user.name, email: req.user.email, isMember: false, limitCents: 0 } });
    }
    return createOrder(tx, {
      club, channel: 'ONLINE', fulfilment: b.fulfilment, paymentMethod: b.paymentMethod, membership,
      customer: req.user, customerName: req.user.name, locationId, shipAddress: b.fulfilment === 'SHIP' ? { ...b.shipAddress, lat: shipTo.lat, lng: shipTo.lng } : b.shipAddress,
      lines: b.lines, promoCode: b.promoCode, anyLocation: !!(mods.locations && b.anyLocation), useStoreCredit: b.useStoreCredit,
      actorKind: 'PLAYER', actorName: req.user.name, userId: req.user.id
    });
  }, { timeout: 20000, maxWait: 10000 });
  if (mods.locations && b.pickupEta === 'NEXT_DAY') await event(prisma, order.id, 'Reserved for next-day pickup (not on the shelf at the desk today)', 'PLAYER', req.user.name);
  await notifyUser(req.user.id, { kind: 'order', title: `Order ${order.seq != null ? 'A-' + String(order.seq).padStart(5, '0') : ''} placed`, body: `${club.name} has it and will update you here.`, link: '/me/orders/' + order.id });
  await alertClub(club.id, { kind: 'order', title: `New online order ${orderNo(order.seq)}`, body: `${req.user.name} · ${b.lines.reduce((s, l) => s + l.qty, 0)} item${b.lines.reduce((s, l) => s + l.qty, 0) === 1 ? '' : 's'} · ${b.fulfilment === 'SHIP' ? 'delivery' : 'pickup'}`, link: `/club/${club.id}/orders` });
  res.status(201).json({ id: order.id });
});

// What would this cart cost with a coupon code? No side effects: the real discount is applied at checkout.
store.post('/:slug/promo-preview', async (req, res) => {
  const club = await liveClub(req.params.slug);
  const b = parse(z.object({ lines: z.array(z.object({ variantId: z.string(), qty: z.number().int().positive().max(20), hasStringing: z.boolean().optional() })).min(1).max(30), code: z.string().trim().max(30).optional() }), req.body);
  const variants = await prisma.variant.findMany({ where: { id: { in: b.lines.map((l) => l.variantId) }, clubId: club.id }, include: { product: true } });
  const by = Object.fromEntries(variants.map((v) => [v.id, v]));
  const lines = b.lines.filter((l) => by[l.variantId]).map((l) => { const v = by[l.variantId]; return { sport: v.product.sport, category: v.product.category, brand: v.product.brand, totalCents: v.priceCents * l.qty }; });
  const strQty = b.lines.filter((l) => l.hasStringing).reduce((s, l) => s + l.qty, 0);
  if (strQty > 0) {
    const svc = await prisma.variant.findFirst({ where: { clubId: club.id, sku: STRING_SKU }, include: { product: true } });
    if (svc) lines.push({ sport: svc.product?.sport || 'Service', category: svc.product?.category || 'Service', brand: svc.product?.brand || null, totalCents: svc.priceCents * strQty });
  }
  const subtotalCents = lines.reduce((s, l) => s + l.totalCents, 0);
  try {
    const best = await bestPromotion(prisma, club.id, { lines, code: b.code });
    res.json({ subtotalCents, discountCents: best?.discountCents || 0, label: best ? promoLabel(best.promo) : null });
  } catch (e) {
    if (e.status === 400) return res.json({ subtotalCents, discountCents: 0, error: e.message });
    throw e;
  }
});

// ================= Signed-in player: /api/me =================
export const me = Router();
me.use(requireAuth);

me.get('/orders', listOrders);

me.get('/orders/:id', async (req, res) => {
  const o = await prisma.order.findFirst({ where: { id: req.params.id, customerId: req.user.id }, include: playerInclude, omit: { pickupCode: false } });
  if (!o) throw notFound('Order not found');
  const returnable = returnableLines(o);
  res.json({ ...playerOrder(o), cancel: cancelability(o), returnable, returns: o.returns.map((x) => ({ ...x, number: returnNo(x.seq) })) });
});

// Lines a player can still send back: online delivered/collected orders within the window, not strung, not a service.
function returnableLines(o) {
  if (o.channel !== 'ONLINE' || o.status !== 'COMPLETED') return [];
  const ageDays = (Date.now() - new Date(o.completedAt || o.createdAt).getTime()) / 86400000;
  if (ageDays > o.club.returnWindowDays) return [];
  const already = {};
  for (const ret of o.returns) if (ret.status !== 'REJECTED') for (const l of ret.lines) already[l.orderLineId] = (already[l.orderLineId] || 0) + l.qty;
  const jobLineIds = new Set((o.stringJobs || []).map((j) => j.orderLineId).filter(Boolean));
  return o.lines
    .filter((l) => !l.variant.isService && !l.stringJobId && !jobLineIds.has(l.id))
    .map((l) => ({ orderLineId: l.id, name: l.name, maxQty: l.qty - (already[l.id] || 0), unitCents: l.unitCents }))
    .filter((l) => l.maxQty > 0);
}

me.post('/orders/:id/returns', async (req, res) => {
  const b = parse(z.object({
    reason: z.string().trim().min(3, 'Tell the club why'),
    note: z.string().trim().optional(),
    preferred: z.enum(['REFUND', 'STORE_CREDIT', 'EXCHANGE']),
    lines: z.array(z.object({ orderLineId: z.string(), qty: z.number().int().positive() })).min(1, 'Pick an item')
  }), req.body);
  const o = await prisma.order.findFirst({ where: { id: req.params.id, customerId: req.user.id }, include: orderInclude });
  if (!o) throw notFound('Order not found');
  const allowed = Object.fromEntries(returnableLines(o).map((l) => [l.orderLineId, l.maxQty]));
  for (const l of b.lines) if (!allowed[l.orderLineId] || l.qty > allowed[l.orderLineId]) throw badRequest('One of those items cannot be returned');
  const ret = await prisma.returnRequest.create({
    data: { clubId: o.clubId, orderId: o.id, reason: b.reason, note: b.note, preferred: b.preferred, lines: { create: b.lines } }
  });
  await event(prisma, o.id, 'Return ' + returnNo(ret.seq) + ' requested · ' + b.reason, 'PLAYER', req.user.name);
  await alertClub(o.clubId, { kind: 'return', title: `Return ${returnNo(ret.seq)} requested`, body: `${req.user.name} · ${b.reason}`, link: `/club/${o.clubId}/returns` });
  res.status(201).json({ ...ret, number: returnNo(ret.seq) });
});

me.get('/memberships', async (req, res) => {
  const mods = await getClubModules();
  const list = await prisma.membership.findMany({
    where: { userId: req.user.id },
    include: {
      club: { select: { id: true, name: true, slug: true, currency: true } },
      ...(mods.members && {
        statements: { orderBy: { createdAt: 'desc' }, take: 6 },
        entries: { orderBy: { createdAt: 'desc' }, take: 10 }
      })
    }
  });
  const memberships = mods.members
    ? list
    : list.map((m) => ({ ...m, isMember: false, memberNo: null, balanceCents: 0, limitCents: 0, entries: [], statements: [] }));
  const jobs = await prisma.stringJob.findMany({ where: { customerId: req.user.id, status: { not: 'COLLECTED' } }, include: { club: { select: { name: true } } } });
  res.json({ memberships, stringJobs: jobs });
});

// Up to 5 clubs a player plays at often, used to default the pickup-club picker at checkout
// instead of geo-location. Favoriting a club you've never ordered from creates a guest link to it.
const FAVORITE_LIMIT = 5;

me.get('/favorite-clubs', async (req, res) => {
  const [rows, off] = await Promise.all([
    prisma.membership.findMany({
      where: { userId: req.user.id, isFavorite: true },
      include: { club: { select: { slug: true, name: true, city: true, country: true, status: true } } },
      orderBy: { createdAt: 'asc' }
    }),
    getDisabledMarkets()
  ]);
  res.json(rows.filter((m) => m.club.status === 'LIVE' && isClubMarketEnabled(m.club, off)).map((m) => ({ slug: m.club.slug, name: m.club.name, city: m.club.city })));
});

me.post('/favorite-clubs/:slug', async (req, res) => {
  const club = await prisma.club.findUnique({ where: { slug: req.params.slug } });
  if (!club || club.status !== 'LIVE' || !isClubMarketEnabled(club, await getDisabledMarkets())) throw notFound('Club not found');
  let membership = await prisma.membership.findUnique({ where: { clubId_userId: { clubId: club.id, userId: req.user.id } } });
  if (membership?.isFavorite) return res.json({ ok: true });
  const count = await prisma.membership.count({ where: { userId: req.user.id, isFavorite: true } });
  if (count >= FAVORITE_LIMIT) throw badRequest(`You can save up to ${FAVORITE_LIMIT} clubs — remove one first`);
  membership = membership
    ? await prisma.membership.update({ where: { id: membership.id }, data: { isFavorite: true } })
    : await prisma.membership.create({ data: { clubId: club.id, userId: req.user.id, name: req.user.name, email: req.user.email, isMember: false, limitCents: 0, isFavorite: true } });
  res.status(201).json({ ok: true });
});

me.delete('/favorite-clubs/:slug', async (req, res) => {
  const club = await prisma.club.findUnique({ where: { slug: req.params.slug } });
  if (!club) throw notFound('Club not found');
  await prisma.membership.updateMany({ where: { clubId: club.id, userId: req.user.id }, data: { isFavorite: false } });
  res.json({ ok: true });
});
