// Thin fetch wrapper. Every call sends the saved token; errors become thrown Error(message).
const TOKEN_KEY = 'armerd_token';
// Empty when the web app and API share an address (Docker/Render, or the dev proxy). Set VITE_API_URL at build time when
// the web app is hosted separately (Vercel/Netlify), e.g. https://armerd-api.vercel.app
const BASE_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const API = BASE_ORIGIN + '/api';
// Resolves server-hosted assets (/uploads/...) against VITE_API_URL when web and API live on different origins (e.g. Vercel).
export const assetUrl = (url) => (!url ? url : /^https?:\/\//i.test(url) || url.startsWith('data:') ? url : BASE_ORIGIN + url);

const getCache = new Map();
const inflightGets = new Map();
const MAX_CACHE_ENTRIES = 120;
let cacheToken = null;
let mutationEpoch = 0;

export const getToken = () => localStorage.getItem(TOKEN_KEY);

export function invalidateApiCache() {
  getCache.clear();
  inflightGets.clear();
  mutationEpoch += 1;
}

function syncCacheScope() {
  const t = getToken() || '';
  if (cacheToken !== t) {
    cacheToken = t;
    invalidateApiCache();
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('armerd:logout', invalidateApiCache);
}

export const setToken = (t) => {
  if (t) localStorage.setItem(TOKEN_KEY, t);
  else localStorage.removeItem(TOKEN_KEY);
  syncCacheScope();
  invalidateApiCache();
};

export async function api(path, { method = 'GET', body, reason } = {}) {
  const verb = String(method || 'GET').toUpperCase();
  if (verb !== 'GET') invalidateApiCache();
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;
  if (reason) headers['X-Admin-Reason'] = encodeURIComponent(reason);
  const res = await fetch(API + path, { method: verb, headers, body: body ? JSON.stringify(body) : undefined });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  if (verb !== 'GET') invalidateApiCache();
  return data;
}

export function peekCachedGet(path) {
  if (!path) return undefined;
  syncCacheScope();
  const hit = getCache.get(path);
  return hit ? hit.data : undefined;
}

export async function cachedGet(path, { force = false, freshMs = 2500 } = {}) {
  syncCacheScope();
  if (!force && freshMs > 0) {
    const hit = getCache.get(path);
    if (hit && Date.now() - hit.at < freshMs) return hit.data;
  }
  const existing = !force ? inflightGets.get(path) : null;
  if (existing && existing.epoch === mutationEpoch) return existing.promise;
  const startEpoch = mutationEpoch;
  const promise = api(path)
    .then((data) => {
      if (startEpoch === mutationEpoch) {
        if (getCache.size >= MAX_CACHE_ENTRIES) {
          const oldest = getCache.keys().next().value;
          if (oldest !== undefined) getCache.delete(oldest);
        }
        getCache.delete(path);
        getCache.set(path, { data, at: Date.now() });
      }
      return data;
    })
    .finally(() => {
      const cur = inflightGets.get(path);
      if (cur?.promise === promise) inflightGets.delete(path);
    });
  inflightGets.set(path, { promise, epoch: startEpoch });
  return promise;
}

export function prefetchApi(path, freshMs = 15000) {
  if (!path) return;
  cachedGet(path, { freshMs }).catch(() => {});
}

export const post = (path, body, opts) => api(path, { method: 'POST', body, ...opts });
export const patch = (path, body, opts) => api(path, { method: 'PATCH', body, ...opts });
export const del = (path, opts) => api(path, { method: 'DELETE', ...opts });

// Downloads an authenticated binary export (CSV/PDF) since plain links can't send the sign-in token.
async function downloadFile(path, filename, fallbackError) {
  const token = getToken();
  const res = await fetch(API + path, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || fallbackError);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export const downloadCsv = (path, filename) => downloadFile(path, filename, 'Export failed');
export const downloadPdf = (path, filename) => downloadFile(path, filename, 'PDF download failed');

// Admin writes need a reason; it is stored in the audit log and shown to the club.
export function askReason(action) {
  const r = window.prompt(`Reason for: ${action}\n(This is shown to the club and kept in the audit log)`);
  return r && r.trim().length >= 3 ? r.trim() : null;
}
