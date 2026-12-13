import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/db.js';
import { parse, HttpError } from '../lib/http.js';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import QRCode from 'qrcode';
import { signToken, publicUser, requireAuth } from '../lib/auth.js';
import { config } from '../lib/config.js';
import { audit } from '../lib/audit.js';
import { encrypt, decrypt } from '../lib/secrets.js';
import { newSecret, verifyCode, otpauthUrl, newRecoveryCodes, hashRecovery } from '../lib/totp.js';
import { capsFor } from '../lib/perms.js';
import { getClubModules } from '../lib/features.js';
import { notify } from '../lib/notify.js';

const r = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name'),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  phone: z.string().trim().optional(),
  password: z.string().min(8, 'Use at least 8 characters')
});

r.post('/register', async (req, res) => {
  const body = parse(registerSchema, req.body);
  const exists = await prisma.user.findUnique({ where: { email: body.email } });
  if (exists) throw new HttpError(409, 'An account with this email already exists. Sign in instead.');
  const user = await prisma.user.create({
    data: { name: body.name, email: body.email, phone: body.phone || null, passwordHash: await bcrypt.hash(body.password, 10) }
  });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
});

r.post('/login', async (req, res) => {
  // `portal` is which sign-in page the person used: players (header), clubs or Armerd admins (footer).
  const body = parse(z.object({ email: z.string().trim().toLowerCase(), password: z.string(), portal: z.enum(['player', 'club', 'admin', 'rider']).optional() }), req.body);
  const user = await prisma.user.findUnique({ where: { email: body.email } });
  if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
    throw new HttpError(401, 'Email or password is incorrect');
  }
  if (user.suspended) throw new HttpError(403, 'This account is suspended. Contact support@armerd.com.');
  // Each sign-in page only takes its own kind of account. Checked after the password, so this never
  // reveals what kind of account an email is to someone who doesn't know the password.
  if (body.portal) {
    const isStaff = (await prisma.clubStaff.count({ where: { userId: user.id } })) > 0;
    const rider = await prisma.rider.findUnique({ where: { userId: user.id } });
    if (body.portal === 'rider' && !rider) throw new HttpError(403, 'This sign-in is for Armerd delivery partners. Want to deliver with us? Choose “Become a delivery partner” in the footer.');
    if (rider && body.portal !== 'rider') throw new HttpError(403, 'This is a delivery partner account. Use Delivery partner sign in at the bottom of the page.');
    if (body.portal === 'admin' && !user.isAdmin) throw new HttpError(403, 'This sign-in is for the Armerd team. Players sign in from the header, clubs from Club sign in in the footer.');
    if (body.portal === 'club' && !isStaff) {
      // Allow a fresh user who registered for club onboarding (/register?club=1) and hasn't finished /start yet.
      const [orders, memberships] = await Promise.all([
        prisma.order.count({ where: { customerId: user.id } }),
        prisma.membership.count({ where: { userId: user.id } })
      ]);
      if (user.isAdmin || orders > 0 || memberships > 0) {
        throw new HttpError(403, 'No club is linked to this account. Players sign in from the header. To open a club, choose “Set up your pro shop”.');
      }
    }
    if (body.portal === 'player' && (user.isAdmin || isStaff)) throw new HttpError(403, user.isAdmin ? 'This is an Armerd team account. Use Armerd team sign in at the bottom of the page.' : 'This is a club team account. Use Club sign in at the bottom of the page.');
  }
  // Admins with two-step sign-in finish with a code from their authenticator app (or a recovery code).
  if (user.isAdmin && user.totpEnabledAt) {
    return res.json({ mfaRequired: true, mfaToken: jwt.sign({ sub: user.id, purpose: 'mfa' }, config.jwtSecret, { expiresIn: '5m' }) });
  }
  res.json({ token: signToken(user), user: publicUser(user) });
});

const hashReset = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');

r.post('/forgot-password', async (req, res) => {
  const { email } = parse(z.object({ email: z.string().trim().toLowerCase().email('Enter a valid email') }), req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (user && !user.suspended) {
    const token = crypto.randomBytes(24).toString('hex');
    await prisma.user.update({
      where: { id: user.id },
      data: { resetTokenHash: hashReset(token), resetTokenExpiry: new Date(Date.now() + 30 * 60000) }
    });
    notify(user.email, `Reset your Armerd password: ${config.appUrl}/reset-password?token=${token}`);
  }
  res.json({ ok: true });
});

r.post('/reset-password', async (req, res) => {
  const b = parse(z.object({
    token: z.string().min(16),
    newPassword: z.string().min(8, 'Use at least 8 characters')
  }), req.body);
  const user = await prisma.user.findFirst({
    where: { resetTokenHash: hashReset(b.token), resetTokenExpiry: { gt: new Date() } }
  });
  if (!user || user.suspended) throw new HttpError(400, 'This reset link is invalid or has expired.');
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(b.newPassword, 10),
      resetTokenHash: null,
      resetTokenExpiry: null,
      tokenVersion: { increment: 1 }
    }
  });
  res.json({ ok: true });
});

const MAX_MFA_TRIES = 5;
// Checks a 6-digit code or a recovery code. Wrong tries are counted and lock the account for 15 minutes after five.
async function checkSecondStep(userId, code) {
  const u = await prisma.user.findUnique({ where: { id: userId }, omit: { totpSecret: false, recoveryCodes: false } });
  if (!u || !u.isAdmin || !u.totpEnabledAt || !u.totpSecret) throw new HttpError(401, 'Sign in again.');
  if (u.mfaLockUntil && u.mfaLockUntil > new Date()) throw new HttpError(429, 'Too many wrong codes. Try again in a few minutes.');
  const given = String(code || '').trim();
  let ok = false, data = {};
  const step = verifyCode(decrypt(u.totpSecret), given, { lastStep: u.totpLastStep });
  if (step != null) { ok = true; data = { totpLastStep: step }; }
  else if (/[a-z]/i.test(given) && Array.isArray(u.recoveryCodes)) {
    const h = hashRecovery(given);
    if (u.recoveryCodes.includes(h)) { ok = true; data = { recoveryCodes: u.recoveryCodes.filter((x) => x !== h) }; }
  }
  if (!ok) {
    const fails = u.mfaFails + 1;
    await prisma.user.update({ where: { id: u.id }, data: fails >= MAX_MFA_TRIES ? { mfaFails: 0, mfaLockUntil: new Date(Date.now() + 15 * 60000) } : { mfaFails: fails } });
    throw new HttpError(401, fails >= MAX_MFA_TRIES ? 'Too many wrong codes. Try again in 15 minutes.' : 'That code isn’t right. Check the code in your authenticator app.');
  }
  await prisma.user.update({ where: { id: u.id }, data: { ...data, mfaFails: 0, mfaLockUntil: null } });
  return u;
}

r.post('/login/mfa', async (req, res) => {
  const b = parse(z.object({ mfaToken: z.string(), code: z.string().min(6).max(20) }), req.body);
  let sub;
  try { const t = jwt.verify(b.mfaToken, config.jwtSecret); if (t.purpose !== 'mfa') throw new Error('x'); sub = t.sub; } catch { throw new HttpError(401, 'That sign-in expired. Enter your password again.'); }
  const u = await checkSecondStep(sub, b.code);
  if (u.suspended) throw new HttpError(403, 'This account is suspended. Contact support@armerd.com.');
  res.json({ token: signToken(u), user: publicUser(u) });
});

// ---- Two-step sign-in settings (Armerd admins) ----
const adminOnly = (req, _res, next) => (req.user?.isAdmin ? next() : next(new HttpError(403, 'Two-step sign-in is for Armerd admins.')));
const mfaInfo = (u) => ({ enabled: !!u.totpEnabledAt, required: config.adminMfaRequired, recoveryCodesLeft: Array.isArray(u.recoveryCodes) ? u.recoveryCodes.length : 0 });

r.get('/mfa', requireAuth, adminOnly, async (req, res) => {
  const u = await prisma.user.findUnique({ where: { id: req.user.id }, omit: { recoveryCodes: false } });
  res.json(mfaInfo(u));
});

// Step 1: make a new key and show it as a QR code. Nothing is switched on until a code from the app is confirmed.
r.post('/mfa/setup', requireAuth, adminOnly, async (req, res) => {
  if (req.user.totpEnabledAt) throw new HttpError(400, 'Two-step sign-in is already on. Turn it off first to set up a new phone.');
  const secret = newSecret();
  await prisma.user.update({ where: { id: req.user.id }, data: { totpSecret: encrypt(secret), totpLastStep: null } });
  const url = otpauthUrl({ secret, account: req.user.email });
  res.json({ secret, otpauthUrl: url, qr: await QRCode.toDataURL(url, { margin: 1, width: 240 }) });
});

// Step 2: confirm with a code from the app. Returns the recovery codes once.
r.post('/mfa/enable', requireAuth, adminOnly, async (req, res) => {
  const { code } = parse(z.object({ code: z.string().min(6).max(8) }), req.body);
  const u = await prisma.user.findUnique({ where: { id: req.user.id }, omit: { totpSecret: false } });
  if (u.totpEnabledAt) throw new HttpError(400, 'Two-step sign-in is already on.');
  if (!u.totpSecret) throw new HttpError(400, 'Start the setup first.');
  const step = verifyCode(decrypt(u.totpSecret), code);
  if (step == null) throw new HttpError(400, 'That code isn’t right. Check the code in your authenticator app and try again.');
  const codes = newRecoveryCodes();
  await prisma.user.update({ where: { id: u.id }, data: { totpEnabledAt: new Date(), totpLastStep: step, recoveryCodes: codes.map(hashRecovery), mfaFails: 0, mfaLockUntil: null } });
  await audit(req, { action: 'admin.mfa_enabled', target: u.email });
  res.json({ ok: true, recoveryCodes: codes });
});

// Turning it off (or switching phones) needs the password and a current code.
r.post('/mfa/disable', requireAuth, adminOnly, async (req, res) => {
  const b = parse(z.object({ password: z.string(), code: z.string().min(6).max(20) }), req.body);
  if (!(await bcrypt.compare(b.password, req.user.passwordHash))) throw new HttpError(400, 'Your password isn’t right.');
  await checkSecondStep(req.user.id, b.code);
  await prisma.user.update({ where: { id: req.user.id }, data: { totpSecret: null, totpEnabledAt: null, totpLastStep: null, recoveryCodes: null } });
  await audit(req, { action: 'admin.mfa_disabled', target: req.user.email });
  res.json({ ok: true });
});

// New recovery codes (the old ones stop working). Needs a current code.
r.post('/mfa/recovery-codes', requireAuth, adminOnly, async (req, res) => {
  const b = parse(z.object({ code: z.string().min(6).max(8) }), req.body);
  await checkSecondStep(req.user.id, b.code);
  const codes = newRecoveryCodes();
  await prisma.user.update({ where: { id: req.user.id }, data: { recoveryCodes: codes.map(hashRecovery) } });
  await audit(req, { action: 'admin.mfa_recovery_codes', target: req.user.email });
  res.json({ recoveryCodes: codes });
});

r.get('/me', requireAuth, async (req, res) => {
  const [rider, staff, venues, memberships, mods] = await Promise.all([
    prisma.rider.findUnique({ where: { userId: req.user.id }, select: { id: true, status: true } }),
    prisma.clubStaff.findMany({ where: { userId: req.user.id }, include: { club: { select: { id: true, name: true, slug: true, status: true } } } }),
    prisma.venue.findMany({
      where: { userId: req.user.id },
      select: {
        id: true, clubId: true, name: true, location: true, locationId: true,
        city: true, postcode: true, lat: true, lng: true,
        addressLine: true, phone: true, hours: true,
        taxRateBps: true, returnWindowDays: true, shipFeeCents: true,
        sports: true, upiQrUrl: true
      }
    }),
    prisma.membership.findMany({ where: { userId: req.user.id }, include: { club: { select: { id: true, name: true, slug: true } } } }),
    getClubModules()
  ]);
  const venueByClub = new Map(venues.map((v) => [v.clubId, v]));
  res.json({
    user: publicUser(req.user),
    caps: capsFor(req.user),
    clubs: staff.map((s) => ({ ...s.club, role: s.role, venue: venueByClub.get(s.clubId) || null })),
    mfa: req.user.isAdmin ? { enabled: !!req.user.totpEnabledAt, required: config.adminMfaRequired } : undefined,
    memberships: mods.members
      ? memberships
      : memberships.map((m) => ({ ...m, isMember: false, memberNo: null, balanceCents: 0, limitCents: 0 })),
    rider
  });
});

export default r;
