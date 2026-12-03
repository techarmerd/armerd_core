import { prisma } from './db.js';
import { notify } from './notify.js';

// Tells a club's team something needs attention (the bell on the club back office). Alerts raised lazily can
// pass a `key` so the same thing is only raised once. The owner is also emailed through notify(), which only
// logs until an email provider is connected.
export async function alertClub(clubId, { kind, title, body = null, link = null, key = null }, db = prisma) {
  if (key) {
    const found = await db.clubAlert.findUnique({ where: { clubId_key: { clubId, key } } });
    if (found) return found;
  }
  const row = await db.clubAlert.create({ data: { clubId, kind, title, body, link, key } });
  const owner = await db.clubStaff.findFirst({ where: { clubId, role: 'OWNER' }, include: { user: { select: { email: true } } } });
  notify(owner?.user?.email, title + (body ? '. ' + body : ''));
  return row;
}
