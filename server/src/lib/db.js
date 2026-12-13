import { PrismaClient } from '@prisma/client';

// A pooled connection string (Neon's "-pooler" or Supabase's transaction pooler on :6543) must carry pgbouncer=true
// or queries fail with odd "prepared statement" errors, and Supabase pooler URLs should cap pool size below its
// 15-connection session limit. Add them automatically so nobody has to edit the connection string by hand.
export function withPoolerParams(url) {
  if (!url) return url;
  let out = url;
  const isNeonPooler = /-pooler[.-]/i.test(out);
  const isSupabaseTxPooler = /pooler\.supabase\.com:6543/i.test(out);
  const isSupabaseSessionPooler = /pooler\.supabase\.com:5432/i.test(out);
  if ((isNeonPooler || isSupabaseTxPooler) && !/[?&]pgbouncer=/i.test(out)) {
    out += (out.includes('?') ? '&' : '?') + 'pgbouncer=true';
    if (!/[?&]connect_timeout=/i.test(out)) out += '&connect_timeout=15';
  }
  if ((isSupabaseTxPooler || isSupabaseSessionPooler) && !/[?&]connection_limit=/i.test(out)) {
    out += (out.includes('?') ? '&' : '?') + 'connection_limit=5';
  }
  return out;
}

// pickupCode and pickupAttempts are hidden from every order query by default, so staff and admin
// screens can never leak a player's pickup code. The few places that need them ask with
// omit: { pickupCode: false } (the player's own order views and the hand-over check).
export const prisma = new PrismaClient({
  ...(process.env.DATABASE_URL && { datasourceUrl: withPoolerParams(process.env.DATABASE_URL) }),
  transactionOptions: { maxWait: 10000, timeout: 25000 },
  omit: { user: { totpSecret: true, recoveryCodes: true }, order: { pickupCode: true, pickupAttempts: true }, delivery: { pickupPin: true, pickupAttempts: true, dropPin: true, dropAttempts: true } }
});
