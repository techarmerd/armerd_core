// Money is stored in paise/cents of the club's own currency. money(cents, 'INR') formats it explicitly; with no
// currency it uses the "current" one, which the club back office sets from the club (see ClubLayout) and
// everything else defaults to INR.
const LOCALES = { USD: 'en-US', INR: 'en-IN', GBP: 'en-GB', AUD: 'en-AU', CAD: 'en-CA' };
const SYMBOLS = { INR: '₹', USD: '$', GBP: '£', AUD: 'A$', CAD: 'C$' };
let current = 'INR';
export const setCurrency = (c) => { current = c || 'INR'; };
export const currencyOf = () => current;
export const currencySymbol = (c = current) => SYMBOLS[c] || c || '₹';
const formatters = {};
export const money = (cents, currency = current) => {
  const f = (formatters[currency] ||= new Intl.NumberFormat(LOCALES[currency] || 'en-IN', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  return (cents < 0 ? '−' : '') + f.format(Math.abs(cents || 0) / 100);
};
export const inr = (cents) => money(cents, 'INR');
export const inrWhole = (cents) => (cents < 0 ? '−' : '') + '₹' + Math.round(Math.abs(cents || 0) / 100).toLocaleString('en-IN');
export const usd = (cents) => money(cents, 'USD');
export const usdWhole = (cents) => (cents < 0 ? '−' : '') + '$' + Math.round(Math.abs(cents || 0) / 100).toLocaleString('en-US');

export const toCents = (dollars) => Math.round(Number(String(dollars).replace(/[^0-9.]/g, '')) * 100);

export const when = (d) => {
  const date = new Date(d);
  const diff = (Date.now() - date.getTime()) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff / 60) + ' min ago';
  if (diff < 86400 && new Date().toDateString() === date.toDateString()) return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return date.toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) + ', ' + date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

export const optText = (options) => Object.values(options || {}).join(' · ');

export const titleCase = (s) => (s === 'UPI' ? 'UPI' : (s || '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()));

export const COUNTRY_NAMES = { US: 'United States', IN: 'India', GB: 'United Kingdom', AU: 'Australia', CA: 'Canada' };
export const SPORTS = [
  'Badminton', 'Pickleball', 'Padel', 'Basketball', 'Table Tennis',
  'Squash', 'Tennis', 'Cricket', 'Football', 'Volleyball', 'Swimming', 'Cycling'
];

export const initials = (name) => (name || '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

// ---- Weekly payout periods ----
const DAY = 86400000;
// ISO week string (2026-W47) for a date, matching what <input type="week"> uses.
export function isoWeek(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y = t.getUTCFullYear();
  return `${y}-W${String(Math.ceil(((t - Date.UTC(y, 0, 1)) / DAY + 1) / 7)).padStart(2, '0')}`;
}
export const lastWeek = () => isoWeek(new Date(Date.now() - 7 * DAY));
// "10 Nov – 16 Nov" for a weekly payout; old monthly ones read "Oct 2026".
export function periodLabel(start, end) {
  const s = new Date(start), e = new Date(new Date(end).getTime() - DAY);
  if (e - s > 8 * DAY) return s.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const f = (d) => d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
  return `${f(s)} – ${f(e)}`;
}
