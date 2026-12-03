// Distances travel as miles everywhere (API, database, routing). Countries that use kilometres (India, Canada,
// Australia) see and type km; everything else sees miles. Keep this list in step with server/src/lib/geo.js.
export const KM_PER_MI = 1.609344;
const KM = ['IN', 'CA', 'AU'];
export const unitOf = (country) => (KM.includes(country) ? 'km' : 'mi');
export const toUnit = (mi, country) => (unitOf(country) === 'km' ? mi * KM_PER_MI : mi);
export const fromUnit = (v, country) => (unitOf(country) === 'km' ? Number(v) / KM_PER_MI : Number(v));
// "12.4 km" / "7.7 mi". digits: decimals to keep (trailing zeros are dropped).
export const dist = (mi, country, digits = 1) => `${Number(toUnit(mi ?? 0, country).toFixed(digits))} ${unitOf(country)}`;
// Just the number, for form fields.
export const distNum = (mi, country, digits = 1) => String(Number(toUnit(mi ?? 0, country).toFixed(digits)));
// How far an order may reach: 40 miles, or 60 km.
export const reachText = (country) => (unitOf(country) === 'km' ? '60 km' : '40 miles');
