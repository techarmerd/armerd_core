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

export async function assertValidSports(tx, sports) {
  const active = await tx.sport.findMany({ where: { active: true }, select: { name: true } });
  const allowed = new Set(active.length ? active.map((s) => s.name) : ALLOWED_SPORTS);
  const bad = (sports || []).filter((s) => !allowed.has(s));
  if (bad.length) throw new Error(`Unsupported sport: ${bad.join(', ')}. Supported sports: ${[...allowed].join(', ')}`);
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
  let resolvedClubCat = clubCategoryId
    ? await tx.clubCategory.findFirst({ where: { id: clubCategoryId, clubId } })
    : await tx.clubCategory.findFirst({
        where: { clubId, sport, name: { equals: category, mode: 'insensitive' } }
      });

  let resolvedTplId = templateId || resolvedClubCat?.templateId || null;
  if (!resolvedTplId) {
    const tpl = await tx.categoryTemplate.findFirst({
      where: { sport, name: { equals: category, mode: 'insensitive' } }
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
