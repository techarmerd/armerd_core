// Runs the API (port 4000) and the web app (port 5173) together; Ctrl+C stops both.
import { spawn } from 'node:child_process';

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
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
