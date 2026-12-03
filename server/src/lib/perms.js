// Armerd admin roles. Reading admin pages is open to every admin; changing things needs the capability.
//   SUPER    everything, including settings and managing the Armerd team
//   OPS      clubs (review, edit, create), orders, users, the catalogue
//   SUPPORT  orders and users (help players and clubs)
//   FINANCE  finance (payouts, fees, disputes) and markets (currency, tax)
export const ADMIN_ROLES = { SUPER: 'Super admin', OPS: 'Operations', SUPPORT: 'Support', FINANCE: 'Finance' };
export const CAPABILITIES = ['clubs', 'orders', 'users', 'catalog', 'markets', 'finance', 'settings', 'team', 'delivery'];

const BY_ROLE = {
  SUPER: CAPABILITIES,
  OPS: ['clubs', 'orders', 'users', 'catalog', 'delivery'],
  SUPPORT: ['orders', 'users', 'delivery'],
  FINANCE: ['finance', 'markets']
};

// An admin account without a role (created before roles existed) is treated as SUPER.
export const capsFor = (user) => (user?.isAdmin ? BY_ROLE[user.adminRole || 'SUPER'] || [] : []);
export const can = (user, cap) => capsFor(user).includes(cap);

// Route guard: `needs('catalog')` lets only admins whose role includes that capability through.
import { HttpError } from './http.js';
export const needs = (cap) => (req, _res, next) => {
  if (!can(req.user, cap)) throw new HttpError(403, `Your Armerd role (${ADMIN_ROLES[req.user?.adminRole || 'SUPER'] || req.user?.adminRole}) can't do this. It needs ${cap} access.`);
  next();
};
