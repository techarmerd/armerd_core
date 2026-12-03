// Thin fetch wrapper. Every call sends the saved token; errors become thrown Error(message).
const TOKEN_KEY = 'armerd_token';
// Empty when the web app and API share an address (Docker/Render, or the dev proxy). Set VITE_API_URL at build time when
// the web app is hosted separately (Vercel/Netlify), e.g. https://armerd-api.vercel.app
const BASE_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const API = BASE_ORIGIN + '/api';
// Resolves server-hosted assets (/uploads/...) against VITE_API_URL when web and API live on different origins (e.g. Vercel).
export const assetUrl = (url) => (!url ? url : /^https?:\/\//i.test(url) || url.startsWith('data:') ? url : BASE_ORIGIN + url);

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

export async function api(path, { method = 'GET', body, reason } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = 'Bearer ' + token;
  if (reason) headers['X-Admin-Reason'] = encodeURIComponent(reason);
  const res = await fetch(API + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const post = (path, body, opts) => api(path, { method: 'POST', body, ...opts });
export const patch = (path, body, opts) => api(path, { method: 'PATCH', body, ...opts });
export const del = (path, opts) => api(path, { method: 'DELETE', ...opts });

// Downloads an authenticated CSV export (a plain link can't send the sign-in token).
export async function downloadCsv(path, filename) {
  const token = getToken();
  const res = await fetch(API + path, { headers: token ? { Authorization: 'Bearer ' + token } : {} });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error || 'Export failed');
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// Admin writes need a reason; it is stored in the audit log and shown to the club.
export function askReason(action) {
  const r = window.prompt(`Reason for: ${action}\n(This is shown to the club and kept in the audit log)`);
  return r && r.trim().length >= 3 ? r.trim() : null;
}
