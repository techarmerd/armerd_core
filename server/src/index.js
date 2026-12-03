import app from './app.js';
import { config } from './lib/config.js';
import { logger } from './lib/logger.js';
import { prisma } from './lib/db.js';
import { startJobs } from './lib/jobs.js';

// The long-running server (Docker, Render, a VM). On Vercel the same app runs as a function: see api/index.js.
const server = app.listen(config.port, () => logger.info(`Armerd API on http://localhost:${config.port} (${config.env})`));
const stopJobs = startJobs();

// Finish in-flight requests, then close the database, when the host asks us to stop (a redeploy, a scale-down).
let closing = false;
const shutdown = (signal) => {
  if (closing) return;
  closing = true;
  logger.info({ signal }, 'shutting down');
  stopJobs();
  server.close(async () => { await prisma.$disconnect().catch(() => {}); process.exit(0); });
  setTimeout(() => process.exit(1), 15000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
