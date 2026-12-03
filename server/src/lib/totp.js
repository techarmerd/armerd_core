import crypto from 'node:crypto';

// Time-based one-time passwords (RFC 6238), the 6-digit codes authenticator apps show. HMAC-SHA1, 30-second steps.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export const newSecret = () => base32(crypto.randomBytes(20));

export function base32(buf) {
  let bits = '', out = '';
  for (const b of buf) bits += b.toString(2).padStart(8, '0');
  for (let i = 0; i < bits.length; i += 5) out += ALPHABET[parseInt(bits.slice(i, i + 5).padEnd(5, '0'), 2)];
  return out;
}
export function fromBase32(s) {
  let bits = '';
  for (const c of String(s).toUpperCase().replace(/=+$/, '')) { const v = ALPHABET.indexOf(c); if (v < 0) throw new Error('bad base32'); bits += v.toString(2).padStart(5, '0'); }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function codeAt(secret, step, digits = 6) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = crypto.createHmac('sha1', fromBase32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 0x0f;
  const n = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 10 ** digits).padStart(digits, '0');
}

export const stepNow = (now = Date.now()) => Math.floor(now / 30000);

// The step a code belongs to, allowing one step either side for clock drift; null if it matches none. A step at or
// before lastStep is refused so a code can't be used twice.
export function verifyCode(secret, code, { lastStep = null, now = Date.now() } = {}) {
  const given = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(given)) return null;
  const cur = stepNow(now);
  for (const step of [cur, cur - 1, cur + 1]) {
    if (lastStep != null && step <= lastStep) continue;
    const want = codeAt(secret, step);
    if (crypto.timingSafeEqual(Buffer.from(want), Buffer.from(given))) return step;
  }
  return null;
}

export const otpauthUrl = ({ secret, account, issuer = 'Armerd' }) => `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;

// One-use recovery codes for a lost phone: 8 codes like "k7m2q-x9d4r". Only their hashes are stored.
const RC = 'abcdefghjkmnpqrstuvwxyz23456789';
export const newRecoveryCodes = (n = 8) => Array.from({ length: n }, () => { const c = Array.from(crypto.randomBytes(10), (b) => RC[b % RC.length]).join(''); return c.slice(0, 5) + '-' + c.slice(5); });
export const hashRecovery = (code) => crypto.createHash('sha256').update(String(code).toLowerCase().replace(/[^a-z0-9]/g, '')).digest('hex');
