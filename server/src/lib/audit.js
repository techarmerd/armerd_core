import { prisma } from './db.js';

// Records who did what. Admin writes on a club's behalf always carry a reason.
export function audit(req, { clubId = null, action, target = null, data = null }, db = prisma) {
  return db.auditLog.create({
    data: {
      actorId: req.user?.id ?? null,
      actorKind: req.actorKind || (req.user?.isAdmin ? 'ADMIN' : 'STAFF'),
      clubId,
      action,
      target,
      reason: req.adminReason ?? null,
      data
    }
  });
}
