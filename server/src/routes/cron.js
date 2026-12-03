import { Router } from 'express';
import crypto from 'node:crypto';
import { config } from '../lib/config.js';
import { runJob, JOB_NAMES } from '../lib/jobs.js';

// Background jobs for hosts that can't keep a timer running (Vercel). A scheduler calls GET /api/cron/<job> with
// "Authorization: Bearer <CRON_SECRET>". Without CRON_SECRET set, these routes don't exist.
const r = Router();
r.get('/:job', async (req, res) => {
  const secret = config.cronSecret;
  const given = String(req.headers.authorization || '').replace(/^Bearer /, '');
  const same = secret && given.length === secret.length && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret));
  if (!secret || !same) return res.status(secret ? 401 : 404).json({ error: secret ? 'Not allowed' : 'No such API route' });
  if (!JOB_NAMES.includes(req.params.job)) return res.status(404).json({ error: 'No such job' });
  await runJob(req.params.job);
  res.json({ ok: true, job: req.params.job });
});
export default r;
