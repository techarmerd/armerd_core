// First-time / idempotent setup for a real (non-demo) database.
//   npm --prefix server run db:deploy      (apply migrations)
//   npm --prefix server run db:bootstrap   (this)
//
// Syncs Level 1 Sports (Badminton, Pickleball), Level 2 CategoryTemplates & Level 3 spec schemas,
// Armerd's Badminton & Pickleball master catalogue, markets, and initial Super Admin if requested.
// It creates no clubs, players, orders or other demo data.
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/db.js';
import { seedMasters } from './seed-masters.js';
import { MARKETS } from './seed-platform.js';
import { PAY } from './seed-delivery.js';

export async function bootstrap(db = prisma, env = process.env) {
  const out = {};

  out.catalogue = await seedMasters(db);
  out.templates = out.catalogue.templates;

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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(await bootstrap());
  await prisma.$disconnect();
}
