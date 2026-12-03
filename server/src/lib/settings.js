import { prisma } from './db.js';

// Platform settings: editable by admins, with the old environment variables as the fallback so an
// existing deployment keeps working. Cached briefly because checkout reads the fee on every order.
export const SETTING_DEFS = {
  orderSlaHours: { label: 'Hours before an open online order counts as late', unit: 'hours', def: () => Number(process.env.ORDER_SLA_HOURS || 48), min: 1, max: 336 },
  stuckOnboardingDays: { label: 'Days before onboarding counts as stalled', unit: 'days', def: () => 5, min: 1, max: 60 },
  defaultReturnWindowDays: { label: 'Default return window for new clubs', unit: 'days', def: () => 30, min: 0, max: 120 },
  batchMaxOrders: { label: 'Most orders one rider carries on a trip', unit: 'orders', def: () => 4, min: 1, max: 6 },
  batchPickupRadiusMi: { label: 'Orders are batched only if their clubs are within', unit: 'miles', def: () => 3, min: 0, max: 25 },
  batchDropRadiusMi: { label: 'Orders are batched only if their drops are within', unit: 'miles', def: () => 5, min: 0, max: 25 },
  batchMinSavingPct: { label: 'Least saving an order must add to join a trip', unit: '%', def: () => 25, min: 0, max: 90 },
  batchMaxRouteMi: { label: 'Longest a batched trip may be', unit: 'miles', def: () => 15, min: 3, max: 60 },
  defaultDeliveryRadiusMi: { label: 'Default same-day delivery radius for new clubs', unit: 'miles', def: () => 15, min: 1, max: 40 }
};

let cache = null, at = 0;
export async function getSettings() {
  if (cache && Date.now() - at < 10000) return cache;
  const rows = await prisma.platformSetting.findMany();
  const saved = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  cache = Object.fromEntries(Object.entries(SETTING_DEFS).map(([k, d]) => [k, saved[k] ?? d.def()]));
  at = Date.now();
  return cache;
}
export const clearSettingsCache = () => { cache = null; };

