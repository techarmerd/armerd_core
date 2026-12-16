import { createContext, useContext, useState } from 'react';
import { useMarketplace } from '../marketplace.jsx';
import { NavLink, Link, Outlet, useNavigate, useParams, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { prefetchApi } from '../api.js';

function prefetchClubRoute(to, clubId) {
  if (!clubId || !to) return;
  const base = '/club/' + clubId;
  const suffix = to === base ? '' : to.startsWith(base + '/') ? to.slice(base.length) : null;
  if (suffix == null) return;
  const map = {
    '': [`/clubs/${clubId}/dashboard`],
    '/orders': [`/clubs/${clubId}/orders?status=NEW`],
    '/pos': [`/clubs/${clubId}/products?service=1`],
    '/stringing': [`/clubs/${clubId}/string-jobs`, `/clubs/${clubId}/products`],
    '/inventory': [`/clubs/${clubId}/products?`, `/clubs/${clubId}/categories`],
    '/purchasing': [`/clubs/${clubId}/purchase-orders`],
    '/returns': [`/clubs/${clubId}/returns`],
    '/members': [`/clubs/${clubId}/members?q=`],
    '/promotions': [`/clubs/${clubId}/promotions`],
    '/reports': [`/clubs/${clubId}/reports?days=30`],
    '/cash-up': [`/clubs/${clubId}/cash-up`],
    '/store': [`/clubs/${clubId}/store-settings`],
    '/payouts': [`/clubs/${clubId}/payouts`],
    '/team': [`/clubs/${clubId}/venues`, `/clubs/${clubId}/activity`]
  };
  const paths = map[suffix];
  if (paths) paths.forEach((p) => prefetchApi(p));
}

function prefetchAdminRoute(to) {
  const map = {
    '/admin': ['/admin/overview'],
    '/admin/returns': ['/admin/returns'],
    '/admin/markets': ['/admin/markets'],
    '/admin/launch': ['/admin/marketplace'],
    '/admin/delivery': ['/admin/delivery/overview'],
    '/admin/announcements': ['/admin/announcements'],
    '/admin/settings': ['/admin/modules', '/admin/settings'],
    '/admin/security': ['/admin/mfa']
  };
  const paths = map[to];
  if (paths) paths.forEach((p) => prefetchApi(p));
}
import { useAuth, loginPathFor } from '../auth.jsx';
import { useCart } from '../cart.jsx';
import { useApi, Loading, ErrorBox, LockIcon } from './ui.jsx';
import { Mark } from './Logo.jsx';
import { useLocation2 } from '../location.jsx';
import { setCurrency, SPORTS } from '../format.js';
import NotificationBell from './NotificationBell.jsx';
import { ClubBell, useClubAlerts } from './ClubAlerts.jsx';

const ClubCtx = createContext(null);
export const useClub = () => useContext(ClubCtx);

export function RequireAuth({ children, admin }) {
  const { loading, user } = useAuth();
  const loc = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to={loginPathFor(loc.pathname) + '?next=' + encodeURIComponent(loc.pathname)} replace />;
  if (admin && !user.isAdmin) return <Navigate to="/" replace />;
  return children;
}

function SideFoot({ signInPath = '/login/club', showStore = true }) {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <div className="side-foot">
      <span>{user?.name} · {user?.email}</span>
      {showStore && <Link to="/store" style={{ color: '#c9ccd3' }}>Open player store</Link>}
      <button type="button" onClick={() => { logout(); nav(signInPath); }}>Sign out</button>
    </div>
  );
}

// The two club access levels, as shown to people.
export const ROLE_LABEL = { OWNER: 'Club admin', STAFF: 'Front desk' };

// Wraps pages only the club admin (owner) may open. Staff who type the URL get a clear message.
export function OwnerOnly({ children }) {
  const { club } = useClub();
  if (club.role === 'OWNER') return children;
  return (
    <div className="card pad stack" style={{ maxWidth: 560 }}>
      <h2>Club admin only</h2>
      <span className="muted">This page is for the club admin (owner). You’re signed in as front desk, which covers the POS, orders, stringing, returns, stock and members.</span>
      <Link to={'/club/' + club.id} className="btn" style={{ alignSelf: 'flex-start' }}>Back to overview</Link>
    </div>
  );
}

// Wraps club modules that can be locked globally and unlocked later from Armerd Admin.
export function ModuleGate({ name, label, children }) {
  const { club } = useClub();
  const market = useMarketplace();
  if (market.loading) return <Loading />;
  if (market.modules?.[name]) return children;
  return (
    <div className="card pad stack" style={{ maxWidth: 560 }}>
      <h2>{label} is locked</h2>
      <span className="muted">This section is currently disabled and can be unlocked later by Armerd admin.</span>
      <Link to={'/club/' + club.id} className="btn" style={{ alignSelf: 'flex-start' }}>Back to overview</Link>
    </div>
  );
}

export function ClubLayout() {
  const { clubId } = useParams();
  const { clubs } = useAuth();
  const nav = useNavigate();
  const alerts = useClubAlerts(clubId);
  const [menu, setMenu] = useState(false); // the side menu is a drop-down on phones
  const market = useMarketplace();
  const { data: club, error, reload } = useApi('/clubs/' + clubId);
  if (error) return <div className="main"><ErrorBox error={error} /></div>;
  if (!club) return <Loading what="Opening your club" />;

  setCurrency(club.currency); // every price in the back office is in the club's own currency
  const base = '/club/' + clubId;
  const onboarding = club.status === 'ONBOARDING' || club.status === 'REVIEW';
  const owner = club.role === 'OWNER';
  const mods = market.modules || {};
  const links = [
    onboarding && owner && ['Setup', base + '/setup'],
    ['Overview', base, true],
    [
      mods.orders
        ? <>Orders &amp; fulfilment{alerts.newOrders > 0 && <span className="nav-badge" aria-label={`${alerts.newOrders} new`}>{alerts.newOrders}</span>}</>
        : 'Orders & fulfilment',
      base + '/orders',
      false,
      !mods.orders
    ],
    ['Point of sale', base + '/pos'],
    ['Stringing', base + '/stringing'],
    ['Inventory', base + '/inventory'],
    owner && ['Purchasing', base + '/purchasing'],
    ['Returns & damages', base + '/returns'],
    ['Members & billing', base + '/members', false, !mods.members],
    ['Promotions', base + '/promotions'],
    ['Reports', base + '/reports'],
    ['Cash-up', base + '/cash-up'],
    owner && ['Online store', base + '/store', false, !mods.onlineStore],
    owner && ['Payouts & commission', base + '/payouts'],
    owner && ['Team & settings', base + '/team']
  ].filter(Boolean);

  return (
    <ClubCtx.Provider value={{ club, reloadClub: reload, base }}>
      <div className="shell">
        <aside className={'side' + (menu ? ' open' : '')}>
          <Link to={base} className="brand"><Mark className="mark" />armerd</Link>
          <button type="button" className="side-toggle" aria-expanded={menu} aria-label="Menu" onClick={() => setMenu((m) => !m)}>{menu ? 'Close' : 'Menu'}</button>
          <div className="clubbox">
            <span className="small" style={{ color: '#9ea3ad' }}>Club</span>
            {clubs.length > 1 ? (
              <select aria-label="Switch club" value={clubId} onChange={(e) => nav('/club/' + e.target.value)}>
                {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            ) : <strong>{club.name}</strong>}
            {(() => {
              const currentVenue = club.myVenue || clubs.find((c) => c.id === clubId)?.venue;
              return currentVenue ? <span className="small" style={{ color: '#c9ccd3' }}>{currentVenue.name} · {currentVenue.city || currentVenue.location}</span> : null;
            })()}
            <span className="small" style={{ color: '#9ea3ad' }}>{club.viaAdmin ? 'Viewing as Armerd admin' : (ROLE_LABEL[club.role] || club.role).toLowerCase()} · {club.status.toLowerCase()}</span>
          </div>
          <ClubBell clubId={clubId} alerts={alerts} />
          <nav className="nav" onClick={() => setMenu(false)}>
            {links.map(([label, to, end, locked]) => (locked
              ? <span key={to} className="nav-locked" aria-disabled="true" title="Locked by Armerd admin" onClick={(e) => e.stopPropagation()}><span>{label}</span><LockIcon size={14} /></span>
              : <NavLink key={to} to={to} end={!!end} onMouseEnter={() => prefetchClubRoute(to, clubId)} onFocus={() => prefetchClubRoute(to, clubId)} onPointerDown={() => prefetchClubRoute(to, clubId)}>{label}</NavLink>
            ))}
          </nav>
          <SideFoot showStore={!!mods.onlineStore} />
        </aside>
        <div className="main">
          {club.viaAdmin && <div className="banner">You are viewing {club.name} as Armerd admin. Changes here ask for a reason and appear in the club’s activity log.</div>}
          {club.status === 'ONBOARDING' && club.reviewNote && <div className="banner"><strong>Armerd sent your setup back:</strong> {club.reviewNote} Fix it under Setup, then submit again.</div>}
          {club.status === 'REVIEW' && <div className="banner info">Your store is with Armerd for review. You can keep selling in store with the POS meanwhile.</div>}
          {!market.open && mods.onlineStore && <div className="banner info">Your online store opens when the Armerd marketplace launches, once enough clubs are set up. Until then use the point of sale, inventory, members and stringing. Everything you add now is ready to sell online the day it opens.</div>}
          <Outlet />
        </div>
      </div>
    </ClubCtx.Provider>
  );
}

const ADMIN_ROLE_NAME = { SUPER: 'Super admin', OPS: 'Operations', SUPPORT: 'Support', FINANCE: 'Finance' };

export function AdminLayout() {
  const { user, mfa } = useAuth();
  const loc = useLocation();
  const nav = useNavigate();
  const [menu, setMenu] = useState(false);
  setCurrency('INR'); // admin totals are shown in INR; per-club figures pass their own currency
  const links = [
    ['Platform overview', '/admin', true],
    ['Clubs & onboarding', '/admin/clubs'],
    ['Users', '/admin/users'],
    ['All orders', '/admin/orders'],
    ['Returns', '/admin/returns'],
    ['Catalogue', '/admin/catalogue'],
    ['Markets', '/admin/markets'],
    ['Finance', '/admin/finance'],
    ['Analytics', '/admin/analytics'],
    ['Marketplace launch', '/admin/launch'],
    ['Delivery', '/admin/delivery'],
    ['Announcements', '/admin/announcements'],
    ['Settings', '/admin/settings'],
    ['Security', '/admin/security'],
    ['Audit log', '/admin/audit']
  ];
  return (
    <div className="shell admin-scope">
      <aside className={'side admin' + (menu ? ' open' : '')}>
        <Link to="/admin" className="brand"><Mark className="mark" />armerd<span className="badge-admin">Admin</span></Link>
        <button type="button" className="side-toggle" aria-expanded={menu} aria-label="Menu" onClick={() => setMenu((m) => !m)}>{menu ? 'Close' : 'Menu'}</button>
        <div className="clubbox"><span className="small" style={{ color: '#9ea3ad' }}>Signed in as</span><strong>{user?.name}</strong><span className="small" style={{ color: '#9ea3ad' }}>{ADMIN_ROLE_NAME[user?.adminRole || 'SUPER']}</span></div>
        <form className="side-search" onSubmit={(e) => { e.preventDefault(); const q = new FormData(e.currentTarget).get('q'); if (String(q).trim()) nav('/admin/search?q=' + encodeURIComponent(String(q).trim())); }}><input name="q" type="search" aria-label="Search the platform" placeholder="Search clubs, people, orders" /></form>
        <nav className="nav" onClick={() => setMenu(false)}>{links.map(([label, to, end]) => <NavLink key={to} to={to} end={!!end} onMouseEnter={() => prefetchAdminRoute(to)} onFocus={() => prefetchAdminRoute(to)} onPointerDown={() => prefetchAdminRoute(to)}>{label}</NavLink>)}</nav>
        <SideFoot signInPath="/login/admin" />
      </aside>
      <div className="main">{mfa?.required && !mfa.enabled && loc.pathname !== '/admin/security' ? <Navigate to="/admin/security" replace /> : <Outlet />}</div>
    </div>
  );
}

const NAV_SPORTS = SPORTS;

const FOOT_SPORTS = SPORTS;
const FOOT_CATS = ['Rackets', 'Shuttlecocks', 'Paddles', 'Pickleballs', 'Padel balls', 'Basketballs', 'Bats & Blades', 'Rubbers', 'Shoes', 'Grips', 'Bags'];
const FOOT_BRANDS = ['Yonex', 'Li-Ning', 'Joola', 'Selkirk', 'Bullpadel', 'Nox', 'Nike', 'Spalding', 'Butterfly', 'Stiga'];

export function StoreLayout() {
  const { user, logout } = useAuth();
  const { modules: mods = {} } = useMarketplace();
  const { count } = useCart();
  const nav = useNavigate();
  const { label, openPicker } = useLocation2();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('q') || '');
  const search = (e) => { e.preventDefault(); nav('/store' + (q.trim() ? '?q=' + encodeURIComponent(q.trim()) : '')); };
  return (
    <div className="storefront">
      <div className="promo">Same-day delivery or free pickup · Stock from clubs near you · Stringing on any racquet</div>
      <header className="store-top">
        <div className="store-top-inner">
          <Link to="/store" className="brand" style={{ color: 'var(--ink)' }}><Mark className="mark" style={{ color: 'var(--ink)' }} />armerd</Link>
          <button type="button" className="locbtn" onClick={openPicker} aria-label="Change delivery location">
            <span aria-hidden="true">📍</span>
            <span className="stack" style={{ gap: 0, textAlign: 'left' }}><span className="small muted">{label ? 'Deliver to' : 'Set your'}</span><strong>{label || 'location'}</strong></span>
          </button>
          <form className="searchbar" onSubmit={search} role="search">
            <input type="search" aria-label="Search products" placeholder="Search racquets, shoes, balls, brands…" value={q} onChange={(e) => setQ(e.target.value)} />
            <button type="submit" className="btn primary">Search</button>
          </form>
          <div className="row hdr-actions">
            {user
              ? <><Link to="/me" className="hdr-link"><span className="small muted">Hello, {user.name?.split(' ')[0]}</span><strong>Dashboard</strong></Link>
                  <Link to="/me/orders" className="hdr-link"><span className="small muted">Your</span><strong>Orders</strong></Link></>
              : <Link to="/login" className="hdr-link"><span className="small muted">Hello</span><strong>Sign in</strong></Link>}
            {user && <NotificationBell />}
            <Link to="/cart" className="btn primary" aria-label={`Cart, ${count} items`}>Cart <span className="cartcount">{count}</span></Link>
          </div>
        </div>
        <nav className="catnav" aria-label="Shop by sport">
          <div className="catnav-inner">
            <NavLink to="/store" end>All</NavLink>
            {NAV_SPORTS.map((s) => <Link key={s} to={'/store?sport=' + encodeURIComponent(s)}>{s}</Link>)}
            <Link to="/clubs">Clubs</Link>
            {user ? (
              <>
                <Link to="/me" className="mobile-only">Dashboard</Link>
                <Link to="/me/orders" className="mobile-only">Orders</Link>
                <Link to="/me/account" style={{ marginLeft: 'auto' }}>Account</Link>
                <button type="button" className="linkbtn" onClick={logout}>Sign out</button>
              </>
            ) : (
              <Link to="/login" className="mobile-only" style={{ marginLeft: 'auto' }}>Sign in</Link>
            )}
          </div>
        </nav>
      </header>
      <main className="store-main"><Outlet /></main>
      <footer className="store-foot">
        <div className="foot-trust">
          <div><span aria-hidden="true">⚡</span><strong>Same-day delivery</strong><small>From a club near you</small></div>
          <div><span aria-hidden="true">🏷️</span><strong>Free pickup</strong><small>Collect at the club desk</small></div>
          <div><span aria-hidden="true">🎾</span><strong>Expert stringing</strong><small>On any racquet, at checkout</small></div>
          <div><span aria-hidden="true">↩️</span><strong>Easy returns</strong><small>Within your club’s return window</small></div>
        </div>
        <div className="store-foot-inner">
          <div className="stack foot-about" style={{ gap: 10 }}>
            <Link to="/store" className="brand"><Mark className="mark" />armerd</Link>
            <span className="small">Your club’s pro shop, online. Real stock from real clubs across 12 sports.</span>
            <Link to="/clubs" className="foot-cta">Find a club near you →</Link>
          </div>
          <div className="stack" style={{ gap: 7 }}><strong>Shop by sport</strong>{FOOT_SPORTS.map((s) => <Link key={s} to={'/store?sport=' + encodeURIComponent(s)}>{s}</Link>)}</div>
          <div className="stack" style={{ gap: 7 }}><strong>Popular categories</strong>{FOOT_CATS.map((c) => <Link key={c} to={'/store?category=' + encodeURIComponent(c)}>{c}</Link>)}</div>
          <div className="stack" style={{ gap: 7 }}><strong>Top brands</strong>{FOOT_BRANDS.map((b) => <Link key={b} to={'/store?brand=' + encodeURIComponent(b)}>{b}</Link>)}</div>
          <div className="stack" style={{ gap: 7 }}>
            <strong>Your account</strong>
            <Link to="/me">Dashboard</Link><Link to="/me/orders">Track an order</Link><Link to="/me/orders">Start a return</Link>{mods.members ? <Link to="/me/account">Link your club membership</Link> : <Link to="/me/account">My account</Link>}
            <strong style={{ marginTop: 10 }}>For clubs</strong>
            <Link to="/register?club=1">Open your online shop</Link><Link to="/login/club">Club sign in</Link><Link to="/login/admin">Armerd team sign in</Link>
            <strong style={{ marginTop: 10 }}>Deliver with Armerd</strong>
            <Link to="/rider/apply">Become a delivery partner</Link><Link to="/login/rider">Delivery partner sign in</Link>
          </div>
        </div>
        <div className="foot-bottom">
          <span>© {new Date().getFullYear()} Armerd. Free pro-shop software for racquet and court clubs.</span>
          <span>Orders ship from and are collected at clubs in your own country. Prices shown in each club’s currency.</span>
        </div>
      </footer>
    </div>
  );
}
