// Applies any pending DB migrations, then runs the API (port 4000) and the web app (port 5173) together.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
if (fs.existsSync('server/.env')) {
  const m = spawnSync(
    process.execPath,
    ['--env-file=server/.env', 'server/node_modules/prisma/build/index.js', 'migrate', 'deploy', '--schema=server/prisma/schema.prisma'],
    { encoding: 'utf8' }
  );
  if (m.status !== 0 && m.stderr) console.warn(`[db] migration check skipped: ${m.stderr.trim().split('\n').pop()}`);
}
const procs = [
  ['api', ['--prefix', 'server', 'run', 'dev']],
  ['web', ['--prefix', 'web', 'run', 'dev']]
].map(([name, args]) => {
  const p = spawn(npm, args, { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
  const tag = (line) => line && console.log(`[${name}] ${line}`);
  p.stdout.on('data', (d) => d.toString().split('\n').forEach(tag));
  p.stderr.on('data', (d) => d.toString().split('\n').forEach(tag));
  p.on('exit', (code) => { console.log(`[${name}] exited (${code})`); shutdown(); });
  return p;
});

function shutdown() { procs.forEach((p) => p.exitCode === null && p.kill()); process.exit(); }
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
