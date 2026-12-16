import { prisma } from './db.js';
import { config } from './config.js';

// The player-facing marketplace (browsing clubs' stock, ordering for pickup or delivery) can be closed while clubs
// are being onboarded. Clubs keep using the back office, POS, inventory, members and stringing either way.
// Open/closed lives in the database so an admin flips it without a redeploy. Until someone sets it, a development
// server is open (so the demo works) and a production server is closed.
const KEY = 'marketplaceOpen', TARGET = 'marketplaceTargetClubs';
let cache = null, at = 0;

export async function getMarketplace() {
  if (cache && Date.now() - at < 30000) return cache;
  const rows = await prisma.platformSetting.findMany({ where: { key: { in: [KEY, TARGET] } } });
  const v = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  cache = { open: typeof v[KEY] === 'boolean' ? v[KEY] : (!config.prod || config.demoMode), targetClubs: Number(v[TARGET]) > 0 ? Number(v[TARGET]) : 25 };
  at = Date.now();
  return cache;
}

export async function setMarketplace({ open, targetClubs }) {
  if (typeof open === 'boolean') await prisma.platformSetting.upsert({ where: { key: KEY }, update: { value: open }, create: { key: KEY, value: open } });
  if (targetClubs) await prisma.platformSetting.upsert({ where: { key: TARGET }, update: { value: targetClubs }, create: { key: TARGET, value: targetClubs } });
  cache = null;
}

// Blocks the player-facing API while the marketplace is closed. Armerd admins pass so they can test before opening.
export async function marketplaceGate(req, res, next) {
  const m = await getMarketplace();
  if (m.open || req.user?.isAdmin) return next();
  res.status(403).json({ error: 'The Armerd marketplace isn’t open yet. Clubs are being set up first.', marketplaceClosed: true });
}
