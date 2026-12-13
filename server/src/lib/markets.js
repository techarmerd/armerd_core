import { prisma } from './db.js';

// Countries & cities an admin has switched off under Markets: their clubs don't appear or take orders.
const DISABLED_CITIES_KEY = 'disabledCities';
const TTL_MS = 10000;

export const cityKey = (country, city) => `${String(country || '').trim().toUpperCase()}::${String(city || '').trim().toLowerCase()}`;

let cache = { at: 0, countries: new Set(), cities: new Set(), cityItems: [] };

function normalizeCityList(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const items = [];
  for (const x of raw) {
    const country = String(x?.country || '').trim().toUpperCase();
    const city = String(x?.city || '').trim();
    if (!country || !city) continue;
    const key = cityKey(country, city);
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ country, city });
  }
  return items;
}

export async function getDisabledMarkets() {
  if (Date.now() - cache.at > TTL_MS) {
    const [markets, cityRow] = await Promise.all([
      prisma.market.findMany({ where: { enabled: false }, select: { code: true } }),
      prisma.platformSetting.findUnique({ where: { key: DISABLED_CITIES_KEY } })
    ]);
    const cityItems = normalizeCityList(cityRow?.value);
    cache = {
      at: Date.now(),
      countries: new Set(markets.map((m) => m.code)),
      cities: new Set(cityItems.map((c) => cityKey(c.country, c.city))),
      cityItems
    };
  }
  return cache;
}

export async function disabledCountries() {
  return (await getDisabledMarkets()).countries;
}

export async function disabledCities() {
  return (await getDisabledMarkets()).cities;
}

export async function setCityEnabled(country, city, enabled) {
  const cc = String(country || '').trim().toUpperCase();
  const cName = String(city || '').trim();
  const key = cityKey(cc, cName);
  const row = await prisma.platformSetting.findUnique({ where: { key: DISABLED_CITIES_KEY } });
  const current = normalizeCityList(row?.value).filter((x) => cityKey(x.country, x.city) !== key);
  const next = enabled ? current : [...current, { country: cc, city: cName }];
  await prisma.platformSetting.upsert({
    where: { key: DISABLED_CITIES_KEY },
    update: { value: next },
    create: { key: DISABLED_CITIES_KEY, value: next }
  });
  clearMarketsCache();
  return next;
}

export function clearMarketsCache() {
  cache = { at: 0, countries: new Set(), cities: new Set(), cityItems: [] };
}

export function isClubMarketEnabled(club, disabled) {
  if (!club) return false;
  if (club.country && disabled.countries.has(club.country)) return false;
  if (club.city && disabled.cities.has(cityKey(club.country, club.city))) return false;
  return true;
}
