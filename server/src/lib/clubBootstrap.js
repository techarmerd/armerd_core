export const TIMEZONE = {
  IN: 'Asia/Kolkata',
  GB: 'Europe/London',
  US: 'America/Los_Angeles',
  AU: 'Australia/Sydney',
  CA: 'America/Toronto'
};

export const DELIVERY_FEE = {
  IN: 4900,
  GB: 500,
  US: 895,
  AU: 800,
  CA: 900
};

export function slugifyClub(text, fallback = 'club') {
  const s = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return s || fallback;
}

/** Ensures a club has its default SVC-STRING service variant used by POS and online stringing. */
export async function ensureStringingService(db, clubId, currency = 'INR') {
  const existing = await db.variant.findFirst({ where: { clubId, sku: 'SVC-STRING' } });
  if (existing) return existing;
  const priceCents = currency === 'INR' ? Math.round(2800 / 0.012 / 100) * 100 : 2800;
  const prod = await db.product.create({
    data: {
      clubId,
      name: 'Stringing service',
      sport: 'Service',
      category: 'Service',
      sellOnline: false,
      variants: {
        create: [{ clubId, sku: 'SVC-STRING', priceCents, isService: true }]
      }
    },
    include: { variants: true }
  });
  return prod.variants[0];
}
