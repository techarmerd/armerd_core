import { prisma } from './db.js';
import { config } from './config.js';
import { logger } from './logger.js';
import { weekStart, makePayout } from './finance.js';
import { dispatchCountry } from './dispatch.js';

// Background work that must happen without anyone clicking. Runs inside the API process when JOBS=on. With
// several server copies running, a Postgres advisory lock makes sure each tick is done by exactly one of them.
//   dispatch    every 2 min  group any packed orders that missed batching (safety net)
//   riderSweep  every 2 min  take riders offline if their app stopped reporting a location for 15 minutes
//   payouts     every hour   create last week's club payouts once the week is over (still need marking paid)
//   housekeeping every day   delete old notifications and club alerts so those tables stay small (orders, money and the audit log are never deleted)
const log = logger.child({ job: true });
const LOCKS = { dispatch: 7701, riderSweep: 7702, payouts: 7703, housekeeping: 7704 };

async function exclusive(name, fn) {
  await prisma.$transaction(async (tx) => {
    const [{ ok }] = await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(${LOCKS[name]}) AS ok`;
    if (ok) await fn();
  }, { timeout: 120000, maxWait: 5000 });
}

const jobs = {
  async housekeeping() {
    const ago = (d) => new Date(Date.now() - d * 86400000);
    const n = await prisma.notification.deleteMany({ where: { OR: [{ readAt: { lt: ago(90) } }, { createdAt: { lt: ago(180) } }] } });
    const a = await prisma.clubAlert.deleteMany({ where: { createdAt: { lt: ago(90) } } });
    if (n.count || a.count) log.info({ notifications: n.count, alerts: a.count }, 'old notifications and alerts removed');
  },
  async dispatch() {
    const markets = await prisma.market.findMany({ where: { enabled: true }, select: { code: true } });
    for (const m of markets) {
      const r = await dispatchCountry(m.code);
      if (r.placed || r.newBatches) log.info({ country: m.code, ...r }, 'dispatch sweep grouped orders');
    }
  },
  async riderSweep() {
    const cutoff = new Date(Date.now() - 15 * 60000);
    const r = await prisma.rider.updateMany({ where: { online: true, lastSeenAt: { lt: cutoff }, batches: { none: { status: { in: ['ACCEPTED', 'IN_PROGRESS'] } } } }, data: { online: false } });
    if (r.count) log.info({ riders: r.count }, 'riders taken offline (no location for 15 min)');
  },
  async payouts() {
    if (!config.autoPayouts) return;
    const end = weekStart();
    if (Date.now() < end.getTime() + 2 * 3600000) return; // wait until 02:00 Monday so Sunday's late orders settle
    const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 7);
    let made = 0;
    for (const c of await prisma.club.findMany({ where: { status: { in: ['LIVE', 'PAUSED'] } }, select: { id: true } })) if (await makePayout(c.id, start, end)) made++;
    if (made) log.info({ made, week: start.toISOString().slice(0, 10) }, 'weekly payouts created');
  }
};

export const JOB_NAMES = Object.keys(jobs);
// Run one job once, with the same one-at-a-time lock. Used by the cron endpoint on hosts with no long-running process.
export const runJob = (name) => exclusive(name, jobs[name]);

const EVERY = { dispatch: 2 * 60000, riderSweep: 2 * 60000, payouts: 60 * 60000, housekeeping: 24 * 3600000 };

export function startJobs() {
  if (!config.jobs) return () => {};
  const timers = Object.entries(EVERY).map(([name, ms]) => {
    const run = () => exclusive(name, jobs[name]).catch((e) => log.error({ err: e, name }, 'job failed'));
    const t = setInterval(run, ms);
    setTimeout(run, 10000); // first pass shortly after boot
    return t;
  });
  log.info('background jobs started');
  return () => timers.forEach(clearInterval);
}
