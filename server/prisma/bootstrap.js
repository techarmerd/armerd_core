// First-time setup for a real (non-demo) database. Safe to run again: it only fills in what is missing and never
// overwrites anything an admin has changed.
//   npm --prefix server run db:deploy      (create the tables)
//   npm --prefix server run db:bootstrap   (this)
//
// What it creates:
//   - the category templates and the Armerd master catalogue clubs pick products from
//   - the markets, with rider pay defaults; only the ones in BOOTSTRAP_MARKETS (default "IN") are switched on
//   - the first Armerd super admin, from BOOTSTRAP_ADMIN_EMAIL / BOOTSTRAP_ADMIN_NAME. The password is
//     BOOTSTRAP_ADMIN_PASSWORD, or a random one printed once if you don't set it. Change it after the first sign-in.
// It creates no clubs, players, orders or other demo data.
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/db.js';
import { ALL_TEMPLATES } from './templates.js';
import { seedMasters } from './seed-masters.js';
import { MARKETS } from './seed-platform.js';
import { PAY } from './seed-delivery.js';

export async function bootstrap(db = prisma, env = process.env) {
  const out = {};

  let made = 0;
  for (const [sport, name, attributes, variantOptions] of ALL_TEMPLATES) {
    if (!(await db.categoryTemplate.findFirst({ where: { name } }))) { await db.categoryTemplate.create({ data: { sport, name, attributes, variantOptions } }); made++; }
  }
  out.templates = made;

  out.catalogue = await seedMasters(db);

  const on = new Set(String(env.BOOTSTRAP_MARKETS || 'IN').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean));
  let markets = 0;
  for (const [code, name, currency, fxToUsd, taxBps, deliveryRadiusMi] of MARKETS) {
    if (await db.market.findUnique({ where: { code } })) continue;
    const [riderBaseCents, riderPerMileCents] = PAY[code] || [400, 100];
    await db.market.create({ data: { code, name, currency, fxToUsd, taxBps, deliveryRadiusMi, riderBaseCents, riderPerMileCents, enabled: on.has(code) } });
    markets++;
  }
  out.markets = markets;

  const email = String(env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase();
  if (email) {
    if (await db.user.findUnique({ where: { email } })) out.admin = 'already exists';
    else {
      const password = env.BOOTSTRAP_ADMIN_PASSWORD || crypto.randomBytes(9).toString('base64url');
      if (password.length < 8) throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters');
      await db.user.create({ data: { email, name: env.BOOTSTRAP_ADMIN_NAME || 'Armerd Admin', passwordHash: await bcrypt.hash(password, 10), isAdmin: true, adminRole: 'SUPER' } });
      out.admin = env.BOOTSTRAP_ADMIN_PASSWORD ? `created ${email}` : `created ${email} with password ${password} (shown once: sign in and change it)`;
    }
  } else if (!(await db.user.count({ where: { isAdmin: true } }))) {
    out.admin = 'none yet: set BOOTSTRAP_ADMIN_EMAIL and run again';
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(await bootstrap());
  await prisma.$disconnect();
}
