import { prisma } from './db.js';
import { badRequest } from './http.js';

// Picks the best promotion for a cart. Automatic promotions (no code) apply on their own; a coupon code the
// player typed applies if valid. One promotion per order: whichever takes the most off.
//   lines: [{ sport, category, brand, totalCents }]   (before discount)
const inScope = (p, l) => p.scope === 'ALL' || (p.scope === 'SPORT' && l.sport === p.scopeValue) || (p.scope === 'CATEGORY' && l.category === p.scopeValue) || (p.scope === 'BRAND' && (l.brand || '').toLowerCase() === (p.scopeValue || '').toLowerCase());

export function promoProblem(p, now = new Date()) {
  if (!p.active) return 'That code isn’t active any more.';
  if (p.startsAt && p.startsAt > now) return 'That code isn’t valid yet.';
  if (p.endsAt && p.endsAt < now) return 'That code has expired.';
  if (p.usageLimit != null && p.used >= p.usageLimit) return 'That code has been fully used.';
  return null;
}

export async function bestPromotion(db, clubId, { lines, code }, now = new Date()) {
  const subtotal = lines.reduce((s, l) => s + l.totalCents, 0);
  const promos = await db.promotion.findMany({ where: { clubId, active: true } });
  const typed = code ? String(code).trim().toUpperCase() : null;
  if (typed) {
    const match = promos.find((p) => p.code === typed) || (await db.promotion.findUnique({ where: { clubId_code: { clubId, code: typed } } }));
    if (!match) throw badRequest('That code isn’t valid at this club.');
    const problem = promoProblem(match, now);
    if (problem) throw badRequest(problem);
    if (subtotal < match.minSubtotalCents) throw badRequest('Add a little more to use that code.');
  }
  let best = null;
  for (const p of promos) {
    if (p.code && p.code !== typed) continue; // coupon codes only apply when typed
    if (promoProblem(p, now) || subtotal < p.minSubtotalCents) continue;
    const base = lines.filter((l) => inScope(p, l)).reduce((s, l) => s + l.totalCents, 0);
    if (!base) continue;
    const discountCents = Math.min(base, p.kind === 'PERCENT' ? Math.round((base * p.value) / 100) : p.value);
    if (discountCents > 0 && (!best || discountCents > best.discountCents)) best = { promo: p, discountCents };
  }
  if (typed && (!best || best.promo.code !== typed)) {
    // The typed code is valid but didn't beat an automatic sale, or covers nothing in the cart.
    const typedPromo = promos.find((p) => p.code === typed);
    const base = typedPromo ? lines.filter((l) => inScope(typedPromo, l)).reduce((s, l) => s + l.totalCents, 0) : 0;
    if (!base) throw badRequest('That code doesn’t apply to anything in your cart.');
  }
  return best;
}

export const promoLabel = (p) => p.label || (p.kind === 'PERCENT' ? `${p.value}% off` : 'Discount');

// Does an automatic sale cover this product? Used for the "Sale" badge in the shop.
export const productSale = (promos, product) => {
  const hit = promos.find((p) => !p.code && inScope(p, { sport: product.sport, category: product.category, brand: product.brand }));
  return hit ? promoLabel(hit) : null;
};

export const activeAutomaticPromos = (clubId, db = prisma, now = new Date()) =>
  db.promotion.findMany({ where: { clubId, active: true, code: null, OR: [{ startsAt: null }, { startsAt: { lte: now } }], AND: [{ OR: [{ endsAt: null }, { endsAt: { gte: now } }] }] } });
