import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import { config } from './lib/config.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/db.js';
import { getMarketplace, marketplaceGate } from './lib/marketplace.js';
import { getClubModules } from './lib/features.js';
import cron from './routes/cron.js';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadUser, clubAccess } from './lib/auth.js';
import { errorHandler } from './lib/http.js';
import authRoutes from './routes/auth.js';
import { clubsPublic, clubScoped } from './routes/clubs.js';
import inventory from './routes/inventory.js';
import orders from './routes/orders.js';
import stringing from './routes/stringing.js';
import returns from './routes/returns.js';
import billing from './routes/billing.js';
import purchasing from './routes/purchasing.js';
import clubOps from './routes/clubOps.js';
import { store, me } from './routes/store.js';
import player from './routes/player.js';
import { vendor } from './routes/vendor.js';
import admin from './routes/admin.js';
import rider from './routes/rider.js';

const app = express();
if (config.trustProxy) app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by');
app.use(pinoHttp({
  logger,
  autoLogging: { ignore: (req) => req.url === '/api/health' || req.url.startsWith('/uploads') },
  serializers: {
    req: (req) => ({ method: req.method, url: req.url }),
    res: (res) => ({ statusCode: res.statusCode })
  },
  customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : !config.prod && res.statusCode === 304 ? 'debug' : 'info'),
  customSuccessMessage: (req, res, responseTime) => `${req.method} ${req.url} -> ${res.statusCode} (${responseTime}ms)`,
  customErrorMessage: (req, res, err) => `${req.method} ${req.url} -> ${res.statusCode} (${err.message})`
}));
app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: { policy: 'cross-origin' } }));
// The web app is served from this same server, so browsers need no CORS. Other origins must be listed.
app.use(cors({ origin: config.prod ? (config.corsOrigins.length ? config.corsOrigins : false) : true }));
app.use(express.json({ limit: '5mb' }));
const limited = (max, windowMs, message) => rateLimit({ windowMs, limit: max, standardHeaders: true, legacyHeaders: false, message: { error: message } });
app.use('/api', limited(config.apiRateMax, 60000, 'Too many requests. Slow down and try again in a minute.'));
app.use(['/api/auth/login', '/api/auth/register', '/api/auth/forgot-password', '/api/auth/reset-password', '/api/rider/apply', '/api/store/waitlist'], limited(config.authRateMax, 15 * 60000, 'Too many attempts. Try again in a few minutes.'));
app.use(loadUser);

// Product photos clubs upload (JPEG/PNG/WebP, checked by content when uploaded)
app.use('/uploads', (req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Cache-Control', 'public, max-age=86400'); next(); }, express.static(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads'), { index: false, dotfiles: 'deny' }));

app.use('/uploads', (_req, res) => res.status(404).end()); // a missing photo is a 404, never the app's HTML page

app.get('/api/health', async (_req, res) => {
  try { await prisma.$queryRaw`SELECT 1`; res.json({ ok: true, env: config.env }); } catch { res.status(503).json({ ok: false, error: 'database unreachable' }); }
});
app.use('/api/auth', authRoutes);
app.use('/api/clubs', clubsPublic);
app.use('/api/clubs/:clubId', clubAccess, clubScoped, inventory, orders, stringing, returns, billing, purchasing, clubOps);
// Public facts the web app needs before anything else, and the waiting list. Open even while the marketplace is closed.
app.get('/api/store/config', async (_req, res) => {
  const [m, clubModules] = await Promise.all([getMarketplace(), getClubModules()]);
  res.json({ marketplaceOpen: m.open, cardPayments: config.payments !== 'off', demoMode: !config.prod || config.demoMode, clubModules });
});
app.post('/api/store/waitlist', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return res.status(400).json({ error: 'Enter a valid email address.' });
  const city = String(req.body?.city || '').trim().slice(0, 60) || null;
  const existing = await prisma.waitlist.findUnique({ where: { email } });
  if (!existing) await prisma.waitlist.create({ data: { email, city } });
  else if (!existing.city && city) await prisma.waitlist.update({ where: { email }, data: { city } });
  res.status(201).json({ ok: true });
});
app.use('/api/cron', cron);
app.use('/api/store', marketplaceGate, store);
app.use('/api/me', me);
app.use('/api/me', player);
app.use('/api/vendor', vendor);
app.use('/api/admin', admin);
app.use('/api/rider', rider);
app.use('/api', (_req, res) => res.status(404).json({ error: 'No such API route' }));

// In production, serve the built web app from the same origin.
const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../web/dist');
if (fs.existsSync(webDist)) {
  app.use(express.static(webDist));
  app.get('/{*splat}', (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
}

app.use(errorHandler);

export default app;
