import { prisma } from './db.js';
import { notify } from './notify.js';

// Tells a player something happened. Always saved as an in-app notification (the bell and /me/notifications).
// Email and SMS go through notify() — today that logs to the console, until an email/SMS provider is connected
// (see notify.js) — and respect the player's preferences.
export const DEFAULT_PREFS = { email: true, sms: false };
export const prefsOf = (user) => ({ ...DEFAULT_PREFS, ...(user?.notifyPrefs || {}) });

export async function notifyUser(userId, { kind = 'order', title, body = null, link = null }, db = prisma) {
  if (!userId) return null;
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, phone: true, notifyPrefs: true } });
  if (!user) return null;
  const row = await db.notification.create({ data: { userId, kind, title, body, link } });
  const prefs = prefsOf(user);
  const text = body ? `${title}. ${body}` : title;
  if (prefs.email) notify(user.email, text);
  if (prefs.sms && user.phone) notify(user.phone, text);
  return row;
}
