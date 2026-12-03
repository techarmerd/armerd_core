export const taxFor = (subtotalCents, taxRateBps) => Math.round((subtotalCents * taxRateBps) / 10000);

// The platform fee now lives in lib/commission.js (platformFeeFor): editable by admins, with per-club overrides.

export const orderNo = (seq) => 'A-' + String(seq).padStart(5, '0');
export const returnNo = (seq) => 'R-' + String(seq).padStart(4, '0');
export const poNo = (seq) => 'PO-' + String(seq).padStart(4, '0');
