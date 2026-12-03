import { config } from './config.js';
import { prisma } from './db.js';
// Straight-line distance between two points, in miles. Good enough for "clubs near you" sorting.
export function milesBetween(lat1, lng1, lat2, lng2) {
  if ([lat1, lng1, lat2, lng2].some((v) => v == null)) return null;
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Who can order from which club. Orders never cross countries and never reach far:
//  - Pickup (and browsing) only within PICKUP_RADIUS_MI of the player.
//  - Same-day delivery only within the club's own deliveryRadiusMi, to a verified address in the club's country.
// Distances are stored and calculated in miles everywhere. Countries that use kilometres (India, Canada, Australia)
// are shown and entered in km; these helpers convert at the edges.
export const KM_PER_MI = 1.609344;
const KM_COUNTRIES = new Set(['IN', 'CA', 'AU']);
export const unitFor = (country) => (KM_COUNTRIES.has(country) ? 'km' : 'mi');
export const toUnit = (mi, country) => (unitFor(country) === 'km' ? mi * KM_PER_MI : mi);
export const fmtDist = (mi, country, digits = 0) => `${Number(toUnit(mi ?? 0, country).toFixed(digits))} ${unitFor(country)}`;
export const PICKUP_RADIUS_MI = 40;
// How far a player may order from: 40 miles, or 60 km where distances are in kilometres.
export const pickupRadiusMi = (country) => (unitFor(country) === 'km' ? 60 / KM_PER_MI : PICKUP_RADIUS_MI);
export function reach(club, lat, lng) {
  const distanceMi = milesBetween(lat, lng, club.lat, club.lng);
  const limit = pickupRadiusMi(club.country);
  return {
    distanceMi,
    pickupOk: distanceMi != null && distanceMi <= limit,
    deliveryOk: distanceMi != null && distanceMi <= Math.min(club.deliveryRadiusMi ?? 15, limit),
    deliveryRadiusMi: club.deliveryRadiusMi ?? 15
  };
}

// Postcode -> coordinates. With GOOGLE_MAPS_KEY set, Google's geocoder (accurate, covers India's pincodes). Without it, the
// free zippopotam.us service, which is fine for the US, UK, Canada and Australia but NOT reliable for India (wrong places
// and missing pincodes), so for India it is used only in development; in production an Indian pincode then resolves to
// nothing and the club sets its location from a phone or tablet at the club instead. Only the postcode and country code
// leave the server. Results are cached; null means "couldn't resolve".
const cache = new Map();
let warned = false;

async function viaGoogle(cc, pc) {
  const url = `https://maps.googleapis.com/maps/api/geocode/json?components=${encodeURIComponent(`country:${cc.toUpperCase()}|postal_code:${pc}`)}&key=${config.googleMapsKey}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) return undefined;
  const j = await r.json();
  if (j.status === 'ZERO_RESULTS') return null;
  if (j.status !== 'OK') { console.error('[geocode] Google said', j.status, j.error_message || ''); return undefined; }
  const res = j.results[0];
  const part = (t) => res.address_components?.find((c) => c.types.includes(t));
  if (part('country')?.short_name !== cc.toUpperCase()) return null; // never accept a result from another country
  return { lat: res.geometry.location.lat, lng: res.geometry.location.lng, city: (part('locality') || part('administrative_area_level_2') || {}).long_name || '', region: part('administrative_area_level_1')?.short_name || '', postcode: pc, country: cc.toUpperCase() };
}

async function viaZippopotam(cc, pc) {
  const r = await fetch(`https://api.zippopotam.us/${cc}/${encodeURIComponent(pc)}`, { signal: AbortSignal.timeout(4000) });
  if (r.status === 404) return null;
  if (!r.ok) return undefined;
  const j = await r.json();
  const p = j.places?.[0];
  return p ? { lat: Number(p.latitude), lng: Number(p.longitude), city: p['place name'], region: p['state abbreviation'] || p.state || '', postcode: j['post code'], country: cc.toUpperCase() } : null;
}

async function viaClubDb(cc, pc) {
  const club = await prisma.club.findFirst({
    where: { country: cc.toUpperCase(), postcode: pc, lat: { not: null }, lng: { not: null } },
    select: { lat: true, lng: true, city: true, postcode: true, country: true }
  });
  return club ? { lat: club.lat, lng: club.lng, city: club.city || '', region: '', postcode: club.postcode, country: club.country } : undefined;
}

async function viaNominatim(cc, pc) {
  const url = `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(pc)}&countrycodes=${encodeURIComponent(cc)}&format=json&addressdetails=1&limit=1`;
  const r = await fetch(url, { headers: { 'User-Agent': 'Armerd/1.0 (https://armerd.com)' }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) return undefined;
  const j = await r.json();
  const p = j?.[0];
  if (!p) return null;
  const a = p.address || {};
  return { lat: Number(p.lat), lng: Number(p.lon), city: a.city || a.town || a.state_district || a.state || '', region: a.state || '', postcode: pc, country: cc.toUpperCase() };
}

export async function geocodePostcode(country, postcode) {
  const cc = String(country || 'IN').toLowerCase().replace(/[^a-z]/g, '').slice(0, 2);
  const pc = String(postcode || '').trim().replace(/\s+/g, '').replace(/[^A-Za-z0-9-]/g, '');
  if (!cc || !pc) return null;
  const key = cc + ':' + pc.toUpperCase();
  if (cache.has(key)) return cache.get(key);
  let result;
  try {
    if (config.googleMapsKey) result = await viaGoogle(cc, pc);
    if (result === undefined) result = await viaClubDb(cc, pc);
    if (result === undefined && cc === 'in') result = await viaNominatim(cc, pc);
    if (result === undefined) result = await viaZippopotam(cc, pc);
    if (result === null && cc === 'in' && !warned) {
      warned = true;
      console.warn('[geocode] GOOGLE_MAPS_KEY is not set; fell back to club DB / Nominatim for Indian pincodes.');
    }
  } catch { return null; }
  if (result === undefined) return null; // a temporary failure: don't remember it
  cache.set(key, result);
  return result;
}
