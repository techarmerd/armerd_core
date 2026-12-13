import { prisma } from './db.js';

// Platform-wide totals add up clubs that price in different currencies, so they are converted to INR
// with the approximate rate on each Market. Club-level numbers stay in the club's own currency.
export async function fxRates(db = prisma) {
  const markets = await db.market.findMany();
  const byCurrency = { USD: 1, INR: 0.012 };
  for (const m of markets) byCurrency[m.currency] = m.fxToUsd;
  return byCurrency;
}
export const toUsd = (cents, currency, rates) => Math.round((cents || 0) * (rates[currency] ?? 1));
export const toInr = (cents, currency, rates) => {
  if (!cents) return 0;
  if ((currency || 'INR') === 'INR') return Math.round(cents);
  const inrRate = rates?.INR || 0.012;
  return Math.round(cents * ((rates?.[currency] ?? 1) / inrRate));
};
