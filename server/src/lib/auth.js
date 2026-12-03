import jwt from 'jsonwebtoken';
import { prisma } from './db.js';
import { HttpError, forbidden } from './http.js';

import { config } from './config.js';
const SECRET = () => config.jwtSecret;

const decodeHeader = (v) => {
  if (!v) return null;
  try { return decodeURIComponent(String(v)); } catch { return String(v); }
};

export const signToken = (user) => jwt.sign({ sub: user.id }, SECRET(), { expiresIn: '30d' });

export const publicUser = (u) => ({
  id: u.id, email: u.email, name: u.name, phone: u.phone, isAdmin: u.isAdmin, adminRole: u.adminRole
});

// Attaches req.user when a valid bearer token is present; never fails.
export async function loadUser(req, _res, next) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) {
    try {
      const { sub } = jwt.verify(h.slice(7), SECRET());
      const user = await prisma.user.findUnique({ where: { id: sub } });
      if (user && !user.suspended) req.user = user;
    } catch {
      // invalid or expired token: treat as signed out
    }
  }
  next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) throw new HttpError(401, 'Sign in to continue');
  next();
}

// Armerd admins must use two-step sign-in when ADMIN_MFA=required (the production default). Until they've set it up, the
// only thing they can do is set it up: every admin route answers 403 with mfaEnrollRequired.
export const mfaBlocked = (user) => !!user?.isAdmin && config.adminMfaRequired && !user.totpEnabledAt;
const enrolFirst = () => new HttpError(403, 'Set up two-step sign-in to continue.', { mfaEnrollRequired: true });

export function requireAdmin(req, _res, next) {
  if (!req.user) throw new HttpError(401, 'Sign in to continue');
  if (!req.user.isAdmin) throw forbidden('Armerd admin access only');
  if (mfaBlocked(req.user)) throw enrolFirst();
  req.actorKind = 'ADMIN';
  req.adminReason = decodeHeader(req.headers['x-admin-reason']) || req.body?.reason || null;
  next();
}

// Club-scoped access for /api/clubs/:clubId/*.
// Staff get access by role. Armerd admins can always read ("view as club");
// an admin write needs an X-Admin-Reason header and is audited against the club.
export async function clubAccess(req, _res, next) {
  if (!req.user) throw new HttpError(401, 'Sign in to continue');
  const clubId = req.params.clubId;
  const club = await prisma.club.findUnique({ where: { id: clubId } });
  if (!club) throw new HttpError(404, 'Club not found');
  req.club = club;

  const staff = await prisma.clubStaff.findUnique({ where: { clubId_userId: { clubId, userId: req.user.id } } });
  if (staff) {
    req.staff = staff;
    req.actorKind = 'STAFF';
    return next();
  }
  if (req.user.isAdmin) {
    if (mfaBlocked(req.user)) throw enrolFirst();
    req.actorKind = 'ADMIN';
    req.staff = { role: 'OWNER', viaAdmin: true };
    if (req.method !== 'GET') {
      const reason = req.headers['x-admin-reason'];
      if (!reason) throw forbidden('Admins need a reason (X-Admin-Reason) to change club data');
      req.adminReason = decodeHeader(reason);
    }
    return next();
  }
  throw forbidden('You are not staff at this club');
}

export const roles = (...allowed) => (req, _res, next) => {
  if (!allowed.includes(req.staff?.role)) {
    throw forbidden('Your role (' + req.staff?.role + ') cannot do this');
  }
  next();
};

// Two tiers of club access:
//   OWNER  Club admin. Everything: team, settings, payouts, purchasing, billing, costs, bulk imports.
//   STAFF  Front desk / manager. Day-to-day counter work: POS, orders, stringing, returns, stock,
//          adding catalogue items, and members. No settings, team, purchasing or costs.
// Armerd admins viewing a club count as OWNER (their writes still need a reason and are audited).
export const ownerOnly = roles('OWNER');
export const staffOrOwner = roles('OWNER', 'STAFF');
export const isOwner = (req) => req.staff?.role === 'OWNER';

export const actorName = (req) => (req.actorKind === 'ADMIN' ? 'Armerd · ' + req.user.name : req.user?.name);
