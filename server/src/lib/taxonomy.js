// Shared taxonomy helpers for Level 1 (Sport), Level 2 (CategoryTemplate & ClubCategory), and Level 3 specs.
export const ALLOWED_SPORTS = [
  'Badminton', 'Pickleball', 'Padel', 'Basketball', 'Table Tennis',
  'Squash', 'Tennis', 'Cricket', 'Football', 'Volleyball', 'Swimming', 'Cycling'
];

export const slugifyCategory = (name) =>
  String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'other';

// Canonical Level-2 names paired with legacy/singular labels used by older seeds or CSV sheets.
const CATEGORY_ALIAS_GROUPS = [
  ['Rackets', 'Racquets', 'Racket', 'Badminton racquet', 'Tennis racquet', 'Squash racquet', 'Padel racket'],
  ['Strings', 'String'],
  ['Paddles', 'Paddle', 'Pickleball paddle', 'Table tennis paddle'],
  ['Shuttlecocks', 'Shuttlecock', 'Balls & shuttles', 'Shuttles', 'Shuttle'],
  ['Grips', 'Grip', 'Overgrip', 'Overgrips'],
  ['Shoes', 'Shoe', 'Court shoes'],
  ['Bags', 'Bag', 'Kit bags', 'Kit bag'],
  ['Apparel', 'Clothing'],
  ['Accessories', 'Accessory'],
  ['Nets', 'Net']
];

export function expandCategoryNames(category) {
  const raw = String(category || '').trim();
  if (!raw) return [];
  const lower = raw.toLowerCase();
  const group = CATEGORY_ALIAS_GROUPS.find((g) => g.some((item) => item.toLowerCase() === lower));
  return group ? [...new Set([raw, ...group])] : [raw];
}

export function categoryWhere(category) {
  const names = expandCategoryNames(category);
  if (!names.length) return {};
  return {
    OR: [
      ...names.map((c) => ({ category: { equals: c, mode: 'insensitive' } })),
      { clubCategory: { is: { name: { equals: String(category).trim(), mode: 'insensitive' } } } },
      { clubCategory: { is: { template: { is: { name: { equals: String(category).trim(), mode: 'insensitive' } } } } } }
    ]
  };
}

export async function assertValidSports(tx, sports) {
  const active = await tx.sport.findMany({ where: { active: true }, select: { name: true } });
  const allowed = new Set(active.length ? active.map((s) => s.name) : ALLOWED_SPORTS);
  const bad = (sports || []).filter((s) => !allowed.has(s));
  if (bad.length) throw new Error(`Unsupported sport: ${bad.join(', ')}. Supported sports: ${[...allowed].join(', ')}`);
}

const ensuredCategories = new Map();
const ENSURED_TTL_MS = 5 * 60 * 1000;

export function clearClubCategoryCache(clubId) {
  if (clubId) ensuredCategories.delete(clubId);
  else ensuredCategories.clear();
}

export function isClubCategoriesEnsured(clubId, sports = []) {
  const key = [...new Set((sports || []).filter(Boolean))].sort().join('|');
  const hit = ensuredCategories.get(clubId);
  return !!hit && hit.key === key && Date.now() - hit.at < ENSURED_TTL_MS;
}

// Ensures every standard Level-2 CategoryTemplate for the club's sports exists in club.ClubCategory.
export async function ensureClubCategories(tx, clubId, sports = []) {
  const list = [...new Set((sports || []).filter(Boolean))];
  if (!list.length) return [];
  const [templates, existing] = await Promise.all([
    tx.categoryTemplate.findMany({
      where: { sport: { in: list }, active: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }]
    }),
    tx.clubCategory.findMany({
      where: { clubId, sport: { in: list } },
      select: { sport: true, name: true, slug: true }
    })
  ]);
  const have = new Set(existing.map((e) => `${e.sport}|${e.name}`.toLowerCase()));
  const haveSlug = new Set(existing.map((e) => `${e.sport}|${e.slug}`.toLowerCase()));
  const toCreate = templates
    .filter((t) => {
      const slug = t.slug || slugifyCategory(t.name);
      return !have.has(`${t.sport}|${t.name}`.toLowerCase()) && !haveSlug.has(`${t.sport}|${slug}`.toLowerCase());
    })
    .map((t) => ({
      clubId,
      sport: t.sport,
      slug: t.slug || slugifyCategory(t.name),
      name: t.name,
      templateId: t.id,
      isCustom: false,
      sortOrder: t.sortOrder || 0,
      active: true
    }));
  if (toCreate.length) {
    await tx.clubCategory.createMany({ data: toCreate, skipDuplicates: true });
  }
  ensuredCategories.set(clubId, { key: [...list].sort().join('|'), at: Date.now() });
  return tx.clubCategory.findMany({
    where: { clubId, active: true },
    include: { template: true },
    orderBy: [{ sport: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }]
  });
}

// Resolves CategoryTemplate (Level 2/3 blueprint) and ClubCategory (per-venue subcategory) for a product.
export async function resolveProductLinks(tx, clubId, { sport, category, templateId, clubCategoryId }) {
  if (!sport || !category || sport === 'Service' || category === 'Service') {
    return { templateId: templateId || null, clubCategoryId: clubCategoryId || null };
  }
  const candidateNames = expandCategoryNames(category);
  let resolvedClubCat = clubCategoryId
    ? await tx.clubCategory.findFirst({ where: { id: clubCategoryId, clubId } })
    : await tx.clubCategory.findFirst({
        where: { clubId, sport, name: { equals: category, mode: 'insensitive' } }
      });
  if (!resolvedClubCat && candidateNames.length > 1) {
    resolvedClubCat = await tx.clubCategory.findFirst({
      where: {
        clubId,
        sport,
        OR: candidateNames.map((n) => ({ name: { equals: n, mode: 'insensitive' } }))
      }
    });
  }

  let resolvedTplId = templateId || resolvedClubCat?.templateId || null;
  if (!resolvedTplId) {
    const tpl = await tx.categoryTemplate.findFirst({
      where: {
        sport,
        OR: candidateNames.map((n) => ({ name: { equals: n, mode: 'insensitive' } }))
      }
    });
    resolvedTplId = tpl?.id || null;
  }

  if (!resolvedClubCat) {
    const slug = slugifyCategory(category);
    const bySlug = await tx.clubCategory.findFirst({ where: { clubId, sport, slug } });
    resolvedClubCat =
      bySlug ||
      (await tx.clubCategory.create({
        data: {
          clubId,
          sport,
          slug,
          name: category,
          templateId: resolvedTplId,
          isCustom: !resolvedTplId,
          sortOrder: resolvedTplId ? 0 : 90,
          active: true
        }
      }));
  }

  return { templateId: resolvedTplId, clubCategoryId: resolvedClubCat.id };
}
