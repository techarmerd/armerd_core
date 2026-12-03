import crypto from 'node:crypto';
import { config } from './config.js';

// Encrypts small secrets (authenticator keys) before they go in the database, so a copy of the database alone can't
// be used to generate admins' codes. AES-256-GCM. The key comes from TOTP_KEY, or is derived from JWT_SECRET if unset.
// Changing the key makes stored secrets unreadable: admins then re-enrol (a Super admin can reset them).
const key = () => crypto.createHash('sha256').update('armerd-totp:' + (config.totpKey || config.jwtSecret)).digest();

export function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function decrypt(blob) {
  const [iv, tag, enc] = String(blob).split('.').map((s) => Buffer.from(s, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}
