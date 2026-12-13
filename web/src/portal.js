// One web app, served on several addresses. Each address is a separate "portal" showing only its own pages:
//
//   armerd.com            players: the marketplace (and the public landing page)
//   clubs.armerd.com      club owners and front desk: the back office, POS, orders
//   admin.armerd.com      the Armerd team (also "view as club" for support)
//   delivery.armerd.com   delivery partners (riders)
//
// Every address keeps its own browser storage, so signing in on one never signs you in on another (a player can't
// stumble into the admin, and a shared tablet at a club stays a club tablet). Asking one address for another portal's
// page sends the browser to the right address. Any other address (localhost, preview links, a plain IP) shows everything,
// which is what development and test deployments want. To try the split locally use http://clubs.localhost:5173 etc.
export const ROOT = 'armerd.com';
const SUB_TO_PORTAL = { clubs: 'club', admin: 'admin', delivery: 'rider' };
const PORTAL_TO_SUB = { player: '', club: 'clubs', admin: 'admin', rider: 'delivery' };

// 'player' | 'club' | 'admin' | 'rider' | 'all'
export function portalOf(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (h === ROOT || h === 'www.' + ROOT) return 'player';
  let sub = null;
  if (h.endsWith('.' + ROOT)) sub = h.slice(0, -(ROOT.length + 1));
  else if (h.endsWith('.localhost')) sub = h.slice(0, -'.localhost'.length);
  else return 'all';
  if (sub === 'www') return 'player';
  return SUB_TO_PORTAL[sub] || 'all';
}

// Which portal a path belongs to: 'player' | 'club' | 'admin' | 'rider' | 'shared' (opens anywhere).
export function ownerOf(pathname, search = '') {
  const p = String(pathname || '/');
  if (p === '/') return 'shared'; // each address decides for itself what its front page is (App.jsx Home)
  if (p.startsWith('/vendor/') || p === '/forgot-password' || p === '/reset-password') return 'shared';
  if (p === '/admin' || p.startsWith('/admin/') || p === '/login/admin') return 'admin';
  if (p === '/club' || p.startsWith('/club/') || p === '/login/club' || p === '/start') return 'club';
  if (p === '/rider' || p.startsWith('/rider/') || p === '/login/rider') return 'rider';
  if (p === '/register') return new URLSearchParams(search).get('club') === '1' ? 'club' : 'player';
  return 'player';
}

// May this portal show this page? The admin portal also opens club pages, for "view as club" support.
export function isAllowed(portal, owner, pathname = '') {
  return portal === 'all' || owner === 'shared' || owner === portal || (portal === 'admin' && owner === 'club' && String(pathname).startsWith('/club/'));
}

// The address of another portal, relative to where we are now (so localhost testing stays on localhost).
export function originFor(target, loc) {
  const sub = PORTAL_TO_SUB[target] ?? '';
  const host = String(loc.hostname || '').toLowerCase();
  const port = loc.port ? ':' + loc.port : '';
  const base = host.endsWith('.' + ROOT) || host === ROOT ? ROOT : 'localhost';
  const protocol = base === ROOT ? 'https:' : loc.protocol;
  return `${protocol}//${sub ? sub + '.' : ''}${base}${base === ROOT ? '' : port}`;
}

export const PORTAL = typeof window === 'undefined' ? 'all' : portalOf(window.location.hostname);

// What the browser tab and an installed app call themselves.
export const PORTAL_META = {
  player: { title: 'Armerd', color: '#15171c', manifest: '/manifests/player.webmanifest', icon: '/icons/player-180.png' },
  club: { title: 'Armerd Club', color: '#15171c', manifest: '/manifests/club.webmanifest', icon: '/icons/club-180.png' },
  admin: { title: 'Armerd Admin', color: '#16244f', manifest: '/manifests/admin.webmanifest', icon: '/icons/admin-180.png' },
  rider: { title: 'Armerd Delivery', color: '#15171c', manifest: '/manifests/delivery.webmanifest', icon: '/icons/delivery-180.png' },
  all: { title: 'Armerd', color: '#15171c', manifest: '/manifests/player.webmanifest', icon: '/icons/player-180.png' }
};
