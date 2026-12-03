import { z } from 'zod';

// Every environment variable the server reads, checked once at start-up. In production a missing or weak
// value stops the server from booting, so a bad deploy fails loudly instead of running insecurely.
const bool = (d) => z.enum(['on', 'off', 'true', 'false', '1', '0']).default(d).transform((v) => ['on', 'true', '1'].includes(v));

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().default('dev-secret'),
  APP_URL: z.string().default('http://localhost:4000'),          // the public address of the web app (links in messages)
  ROOT_DOMAIN: z.string().optional(),                              // e.g. armerd.com: allows https://armerd.com, www, clubs, admin and delivery to call the API
  CORS_ORIGINS: z.string().default(''),                           // comma-separated allowed browser origins; same-origin needs none
  TRUST_PROXY: z.coerce.number().int().default(0),                // 1 when behind one load balancer (Render, Fly, Railway, ALB)
  LOG_LEVEL: z.string().default('info'),
  AUTH_RATE_MAX: z.coerce.number().int().default(0),              // sign-in / sign-up attempts per IP per 15 min (0 = 20 in production, unlimited in dev)
  API_RATE_MAX: z.coerce.number().int().default(0),               // all API calls per IP per minute (0 = 600 in production)
  PAYMENTS: z.enum(['mock', 'off']).optional(),                    // mock: approve every card payment (development or DEMO_MODE=on). off: no online card payments yet
  DEMO_MODE: bool('off'),                                         // set DEMO_MODE=on on a hosted demo (Vercel) to allow PAYMENTS=mock safely
  ADMIN_MFA: z.enum(['required', 'optional']).optional(),         // required (production default): Armerd admins must use an authenticator app
  TOTP_KEY: z.string().optional(),                                 // encrypts admins' authenticator keys in the database (falls back to JWT_SECRET)
  GOOGLE_MAPS_KEY: z.string().optional(),                          // Google Geocoding API key: turns pincodes into map positions (needed for India)
  CRON_SECRET: z.string().optional(),                              // lets a scheduler (Vercel Cron) call /api/cron/:job
  JOBS: bool('off'),                                              // run the background jobs in this process
  AUTO_PAYOUTS: bool('on'),                                       // create last week's payouts automatically (they still need marking paid)
  STORAGE: z.enum(['local', 's3']).default('local'),              // where product photos live
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('ap-south-1'),                    // Mumbai
  S3_ENDPOINT: z.string().optional(),                             // set for Cloudflare R2 or MinIO
  S3_PUBLIC_URL: z.string().optional()                            // public base URL of the bucket or its CDN
});

// A bad configuration stops the server. On a normal host the process exits with the reason in its log. On Vercel an exit just
// shows "FUNCTION_INVOCATION_FAILED", so there the error is thrown and api/index.js answers every request with the reasons
// (setting names and rules, never values), which makes a misconfigured deploy fixable without reading logs.
function fail(title, lines) {
  console.error(title + '\n' + lines.map((l) => '  ' + l).join('\n'));
  if (process.env.VERCEL) throw Object.assign(new Error(title), { problems: lines });
  process.exit(1);
}

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  fail('Invalid environment:', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message.replace(/,?\s*received\s+'[^']*'/i, '')}`));
}
const env = parsed.data;
const prod = env.NODE_ENV === 'production';

const problems = [];
if (prod) {
  if (env.JWT_SECRET === 'dev-secret' || env.JWT_SECRET.includes('change-me') || env.JWT_SECRET.length < 32) problems.push('JWT_SECRET must be a random string of at least 32 characters (try: openssl rand -hex 32)');
  if (!/^https:\/\//.test(env.APP_URL)) problems.push('APP_URL must be the public https address of the app');
  if (env.TRUST_PROXY < 1) console.warn('[config] TRUST_PROXY is 0: behind a load balancer, set it to 1 so rate limits see real client addresses.');
}
const payments = env.PAYMENTS ?? (prod && !env.DEMO_MODE ? 'off' : 'mock');
if (prod && payments === 'mock' && !env.DEMO_MODE) problems.push('PAYMENTS=mock approves every card payment without taking any money. Use PAYMENTS=off until a real payment provider is connected, or set DEMO_MODE=on for a demo.');
if (env.STORAGE === 's3' && (!env.S3_BUCKET || !env.S3_PUBLIC_URL)) problems.push('STORAGE=s3 needs S3_BUCKET and S3_PUBLIC_URL');
if (problems.length) {
  fail('Unsafe configuration:', problems);
}

const appOrigin = (() => { try { return new URL(env.APP_URL).origin; } catch { return ''; } })();
export const config = {
  env: env.NODE_ENV, prod, demoMode: env.DEMO_MODE, port: env.PORT, jwtSecret: env.JWT_SECRET, appUrl: env.APP_URL.replace(/\/$/, ''),
  corsOrigins: [...new Set([appOrigin, ...env.CORS_ORIGINS.split(',').map((s) => s.trim()), ...(env.ROOT_DOMAIN ? ['', 'www.', 'clubs.', 'admin.', 'delivery.'].map((p) => `https://${p}${env.ROOT_DOMAIN.trim().toLowerCase()}`) : [])].filter(Boolean))], trustProxy: env.TRUST_PROXY, logLevel: env.LOG_LEVEL,
  authRateMax: env.AUTH_RATE_MAX || (prod ? 20 : 100000), apiRateMax: env.API_RATE_MAX || (prod ? 600 : 100000),
  adminMfaRequired: (env.ADMIN_MFA ?? (prod ? 'required' : 'optional')) === 'required', totpKey: env.TOTP_KEY,
  googleMapsKey: env.GOOGLE_MAPS_KEY, payments, cronSecret: env.CRON_SECRET, jobs: env.JOBS, autoPayouts: env.AUTO_PAYOUTS,
  storage: { driver: env.STORAGE, bucket: env.S3_BUCKET, region: env.S3_REGION, endpoint: env.S3_ENDPOINT, publicUrl: env.S3_PUBLIC_URL?.replace(/\/$/, '') }
};
