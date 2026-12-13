import jwt from 'jsonwebtoken';
import { prisma } from './db.js';
import { HttpError, forbidden } from './http.js';

import { config } from './config.js';
const SECRET = () => config.jwtSecret;

const decodeHeader = (v) => {
  if (!v) return null;
  try { return decodeURIComponent(String(v)); } catch { return String(v); }
};

export const signToken = (user) => jwt.sign({ sub: user.id, tv: user.tokenVersion ?? 0 }, SECRET(), { expiresIn: '30d' });

export const publicUser = (u) => ({
  id: u.id, email: u.email, name: u.name, phone: u.phone, isAdmin: u.isAdmin, adminRole: u.adminRole
});

// Attaches req.user when a valid bearer token is present; never fails.
export async function loadUser(req, _res, next) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) {
    try {
      const payload = jwt.verify(h.slice(7), SECRET());
      const user = await prisma.user.findUnique({ where: { id: payload.sub } });
      if (user && !user.suspended && (payload.tv ?? 0) === (user.tokenVersion ?? 0)) req.user = user;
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
  const [club, staff] = await Promise.all([
    prisma.club.findUnique({ where: { id: clubId } }),
    prisma.clubStaff.findUnique({ where: { clubId_userId: { clubId, userId: req.user.id } } })
  ]);
  if (!club) throw new HttpError(404, 'Club not found');
  req.club = club;

  if (staff) {
    req.staff = staff;
    req.actorKind = 'STAFF';
    if (staff.role === 'STAFF') {
      req.venue = await prisma.venue.findUnique({
        where: { clubId_userId: { clubId, userId: req.user.id } },
        select: {
          id: true, name: true, location: true, locationId: true,
          city: true, postcode: true, lat: true, lng: true,
          addressLine: true, phone: true, hours: true,
          taxRateBps: true, returnWindowDays: true, shipFeeCents: true,
          sports: true, upiQrUrl: true
        }
      });
    } else {
      req.venue = null;
    }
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
export const staffVenueLocationId = (req) => (!isOwner(req) && req.venue?.locationId ? req.venue.locationId : null);

export function venueOverrides(club, venue) {
  if (!venue) return club;
  return {
    ...club,
    city: venue.city ?? club.city,
    postcode: venue.postcode ?? club.postcode,
    lat: venue.lat ?? club.lat,
    lng: venue.lng ?? club.lng,
    addressLine: venue.addressLine ?? club.addressLine,
    phone: venue.phone ?? club.phone,
    hours: venue.hours ?? club.hours,
    taxRateBps: venue.taxRateBps ?? club.taxRateBps,
    returnWindowDays: venue.returnWindowDays ?? club.returnWindowDays,
    shipFeeCents: venue.shipFeeCents ?? club.shipFeeCents,
    sports: venue.sports?.length ? venue.sports : club.sports,
    upiQrUrl: venue.upiQrUrl ?? club.upiQrUrl
  };
}

export const actorName = (req) => (req.actorKind === 'ADMIN' ? 'Armerd · ' + req.user.name : req.user?.name);
