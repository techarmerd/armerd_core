import { PrismaClient } from '@prisma/client';

// A pooled connection string (Neon's "-pooler" or Supabase's transaction pooler on :6543) must carry pgbouncer=true
// or queries fail with odd "prepared statement" errors. Add it automatically so nobody has to edit the string by hand.
export function withPoolerParams(url) {
  if (!url || /[?&]pgbouncer=/i.test(url)) return url;
  const isNeonPooler = /-pooler[.-]/i.test(url);
  const isSupabaseTxPooler = /pooler\.supabase\.com:6543/i.test(url);
  if (!isNeonPooler && !isSupabaseTxPooler) return url;
  const extra = 'pgbouncer=true' + (/[?&]connect_timeout=/i.test(url) ? '' : '&connect_timeout=15');
  return url + (url.includes('?') ? '&' : '?') + extra;
}

// pickupCode and pickupAttempts are hidden from every order query by default, so staff and admin
// screens can never leak a player's pickup code. The few places that need them ask with
// omit: { pickupCode: false } (the player's own order views and the hand-over check).
export const prisma = new PrismaClient({
  ...(process.env.DATABASE_URL && { datasourceUrl: withPoolerParams(process.env.DATABASE_URL) }),
  omit: { user: { totpSecret: true, recoveryCodes: true }, order: { pickupCode: true, pickupAttempts: true }, delivery: { pickupPin: true, pickupAttempts: true, dropPin: true, dropAttempts: true } }
});
