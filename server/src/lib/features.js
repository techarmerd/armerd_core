import { prisma } from './db.js';

// Club portal sections that can be locked globally and unlocked later from Armerd Admin.
// Stored in PlatformSetting so an admin can toggle any module without a redeploy.
const KEY = 'clubModules';
export const DEFAULT_CLUB_MODULES = {
  orders: false,
  members: false,
  onlineStore: false,
  locations: false
};
export const MODULE_LABELS = {
  orders: 'Orders & fulfilment',
  members: 'Members & billing',
  onlineStore: 'Online store',
  locations: 'Multi-location stock'
};

let cache = null;
let at = 0;

function normalize(raw) {
  const v = raw && typeof raw === 'object' ? raw : {};
  return {
    orders: typeof v.orders === 'boolean' ? v.orders : DEFAULT_CLUB_MODULES.orders,
    members: typeof v.members === 'boolean' ? v.members : DEFAULT_CLUB_MODULES.members,
    onlineStore: typeof v.onlineStore === 'boolean' ? v.onlineStore : DEFAULT_CLUB_MODULES.onlineStore,
    locations: typeof v.locations === 'boolean' ? v.locations : DEFAULT_CLUB_MODULES.locations
  };
}

export async function getClubModules() {
  if (cache && Date.now() - at < 30000) return cache;
  const row = await prisma.platformSetting.findUnique({ where: { key: KEY } });
  cache = normalize(row?.value);
  at = Date.now();
  return cache;
}

export async function setClubModules(patch) {
  const current = await getClubModules();
  const next = { ...current };
  for (const k of Object.keys(DEFAULT_CLUB_MODULES)) {
    if (typeof patch?.[k] === 'boolean') next[k] = patch[k];
  }
  await prisma.platformSetting.upsert({ where: { key: KEY }, update: { value: next }, create: { key: KEY, value: next } });
  cache = next;
  at = Date.now();
  return next;
}

export function clearClubModulesCache() {
  cache = null;
}

export function requireModule(name) {
  return async (_req, res, next) => {
    const mods = await getClubModules();
    if (mods[name]) return next();
    res.status(403).json({
      error: `${MODULE_LABELS[name] || 'This feature'} is currently locked.`,
      moduleLocked: name
    });
  };
}
