import { prisma } from './db.js';
import { fxRates } from './fx.js';
import { notFound } from './http.js';

/** Returns how many INR units correspond to 1 unit of `currency`, using Market.fxToUsd rates. */
export async function inrPerUnitFor(currency, db = prisma) {
  const from = String(currency || 'INR').toUpperCase();
  if (from === 'INR') return 1;
  const rates = await fxRates(db);
  const inrRate = rates?.INR || 0.012;
  return (rates?.[from] ?? 1) / inrRate;
}

const scaleCents = (val, ratio) => (val == null ? null : Math.round(Number(val) * ratio));

function scaleJsonEntries(arr, keys, ratio) {
  if (!Array.isArray(arr)) return arr;
  return arr.map((item) => {
    if (!item || typeof item !== 'object') return item;
    const next = { ...item };
    for (const k of keys) {
      if (typeof next[k] === 'number') next[k] = scaleCents(next[k], ratio);
    }
    return next;
  });
}

/**
 * Converts a club's stored currency and all associated monetary amounts into INR in one transaction.
 */
export async function convertClubToInr(clubId, db = prisma) {
  const run = (fn) => (typeof db.$transaction === 'function' ? db.$transaction(fn, { timeout: 30000 }) : fn(db));
  return run(async (tx) => {
    const club = await tx.club.findUnique({ where: { id: clubId } });
    if (!club) throw notFound('Club not found');
    const fromCurrency = String(club.currency || 'INR').toUpperCase();
    if (fromCurrency === 'INR') {
      return { converted: false, fromCurrency, toCurrency: 'INR', ratio: 1, club };
    }

    const ratio = await inrPerUnitFor(fromCurrency, tx);
    const conv = (n) => scaleCents(n, ratio);

    const [
      variants, memberships, entries, statements, orders, lines,
      pos, poLines, returns, damages, promos, cashUps, payouts, disputes
    ] = await Promise.all([
      tx.variant.findMany({ where: { clubId }, select: { id: true, priceCents: true, costCents: true } }),
      tx.membership.findMany({ where: { clubId }, select: { id: true, balanceCents: true, limitCents: true, storeCreditCents: true } }),
      tx.accountEntry.findMany({ where: { membership: { clubId } }, select: { id: true, amountCents: true } }),
      tx.statement.findMany({ where: { clubId }, select: { id: true, totalCents: true } }),
      tx.order.findMany({
        where: { clubId },
        select: {
          id: true, subtotalCents: true, taxCents: true, shipCents: true, totalCents: true,
          storeCreditCents: true, refundedCents: true, discountCents: true, feeCents: true,
          payments: true, refundLog: true
        }
      }),
      tx.orderLine.findMany({ where: { order: { clubId } }, select: { id: true, unitCents: true } }),
      tx.purchaseOrder.findMany({ where: { clubId }, select: { id: true, totalCostCents: true } }),
      tx.purchaseOrderLine.findMany({ where: { purchaseOrder: { clubId } }, select: { id: true, costCents: true } }),
      tx.returnRequest.findMany({ where: { clubId }, select: { id: true, refundCents: true } }),
      tx.damageLog.findMany({ where: { clubId }, select: { id: true, costCents: true } }),
      tx.promotion.findMany({ where: { clubId }, select: { id: true, kind: true, value: true, minSubtotalCents: true } }),
      tx.cashUp.findMany({
        where: { clubId },
        select: { id: true, floatCents: true, expectedCashCents: true, countedCashCents: true, varianceCents: true, cardCents: true }
      }),
      tx.payout.findMany({ where: { clubId }, select: { id: true, grossCents: true, refundCents: true, feeCents: true, netCents: true } }),
      tx.dispute.findMany({ where: { clubId }, select: { id: true, amountCents: true } })
    ]);

    for (const v of variants) {
      await tx.variant.update({ where: { id: v.id }, data: { priceCents: conv(v.priceCents), costCents: conv(v.costCents) } });
    }
    for (const m of memberships) {
      await tx.membership.update({
        where: { id: m.id },
        data: { balanceCents: conv(m.balanceCents), limitCents: conv(m.limitCents), storeCreditCents: conv(m.storeCreditCents) }
      });
    }
    for (const e of entries) {
      await tx.accountEntry.update({ where: { id: e.id }, data: { amountCents: conv(e.amountCents) } });
    }
    for (const s of statements) {
      await tx.statement.update({ where: { id: s.id }, data: { totalCents: conv(s.totalCents) } });
    }
    for (const o of orders) {
      await tx.order.update({
        where: { id: o.id },
        data: {
          subtotalCents: conv(o.subtotalCents),
          taxCents: conv(o.taxCents),
          shipCents: conv(o.shipCents),
          totalCents: conv(o.totalCents),
          storeCreditCents: conv(o.storeCreditCents),
          refundedCents: conv(o.refundedCents),
          discountCents: conv(o.discountCents),
          feeCents: conv(o.feeCents),
          ...(Array.isArray(o.payments) && { payments: scaleJsonEntries(o.payments, ['cents'], ratio) }),
          ...(Array.isArray(o.refundLog) && {
            refundLog: scaleJsonEntries(o.refundLog, ['cents', 'cashCents', 'cardCents', 'upiCents', 'accountCents', 'storeCreditCents', 'creditCents'], ratio)
          })
        }
      });
    }
    for (const l of lines) {
      await tx.orderLine.update({ where: { id: l.id }, data: { unitCents: conv(l.unitCents) } });
    }
    for (const po of pos) {
      await tx.purchaseOrder.update({ where: { id: po.id }, data: { totalCostCents: conv(po.totalCostCents) } });
    }
    for (const pl of poLines) {
      await tx.purchaseOrderLine.update({ where: { id: pl.id }, data: { costCents: conv(pl.costCents) } });
    }
    for (const ret of returns) {
      await tx.returnRequest.update({ where: { id: ret.id }, data: { refundCents: conv(ret.refundCents) } });
    }
    for (const d of damages) {
      await tx.damageLog.update({ where: { id: d.id }, data: { costCents: conv(d.costCents) } });
    }
    for (const p of promos) {
      await tx.promotion.update({
        where: { id: p.id },
        data: {
          minSubtotalCents: conv(p.minSubtotalCents),
          ...(p.kind === 'AMOUNT' && { value: conv(p.value) })
        }
      });
    }
    for (const cu of cashUps) {
      await tx.cashUp.update({
        where: { id: cu.id },
        data: {
          floatCents: conv(cu.floatCents),
          expectedCashCents: conv(cu.expectedCashCents),
          countedCashCents: conv(cu.countedCashCents),
          varianceCents: conv(cu.varianceCents),
          cardCents: conv(cu.cardCents)
        }
      });
    }
    for (const po of payouts) {
      await tx.payout.update({
        where: { id: po.id },
        data: {
          currency: 'INR',
          grossCents: conv(po.grossCents),
          refundCents: conv(po.refundCents),
          feeCents: conv(po.feeCents),
          netCents: conv(po.netCents)
        }
      });
    }
    for (const dp of disputes) {
      await tx.dispute.update({ where: { id: dp.id }, data: { amountCents: conv(dp.amountCents) } });
    }

    const updated = await tx.club.update({
      where: { id: clubId },
      data: {
        currency: 'INR',
        shipFeeCents: conv(club.shipFeeCents),
        minOrderCents: conv(club.minOrderCents)
      }
    });

    return {
      converted: true,
      fromCurrency,
      toCurrency: 'INR',
      ratio,
      club: updated,
      updatedCounts: { variants: variants.length, orders: orders.length }
    };
  });
}
