import { useState } from 'react';
import { dist } from '../../units.js';
import { Link, useSearchParams } from 'react-router-dom';
import { useApi, Loading, ErrorBox, Empty } from '../../components/ui.jsx';
import { SPORTS, currencySymbol } from '../../format.js';
import { useLocation2, LocationGate } from '../../location.jsx';
import { Gear, SPORT_KIND, ProductCard, HeroArt } from '../../components/Gear.jsx';

const SORTS = [
  ['', 'Recommended'],
  ['nearest', 'Nearest club'],
  ['name', 'Name A–Z'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['stock', 'Most in stock']
];
const PAGE = 24;

const GUIDES = [
  { sport: 'Badminton', kind: 'badminton', tag: 'Rackets & Stringing', title: 'Weight, balance, shaft flex & tension', text: '3U vs 4U, head-heavy vs head-light, and picking string tension from 22 to 29 lbs.', cta: 'Shop badminton', to: '/store?sport=Badminton' },
  { sport: 'Pickleball', kind: 'paddle', tag: 'Paddles', title: 'Core thickness and face texture guide', text: '16mm polymer control vs 14mm power, and raw T700 carbon fiber vs fiberglass faces.', cta: 'Shop pickleball', to: '/store?sport=Pickleball' },
  { sport: 'Padel', kind: 'padel', tag: 'Rackets', title: 'Round vs teardrop vs diamond shapes', text: 'EVA core hardness, carbon weaves, and turf shoes suited for cage and glass courts.', cta: 'Shop padel', to: '/store?sport=Padel' },
  { sport: 'Basketball', kind: 'basketball', tag: 'Game Balls & Shoes', title: 'Indoor leather vs outdoor composite', text: 'Official Size 5/6/7 game balls, high/low-top court shoes, and protective sleeves.', cta: 'Shop basketball', to: '/store?sport=Basketball' },
  { sport: 'Table Tennis', kind: 'ttbat', tag: 'Blades & Rubbers', title: 'Plies, handles and ITTF rubbers', text: 'Match offensive ALC blades, 2.1mm inverted rubbers, and 3-star 40+ ABS balls.', cta: 'Shop table tennis', to: '/store?sport=Table%20Tennis' }
];

// A titled strip of four products for the landing page; each strip is its own small query.
function ProductRow({ title, sub, query, to, loc }) {
  const qs = new URLSearchParams({ ...query, ...(loc && { lat: String(loc.lat), lng: String(loc.lng) }) }).toString();
  const { data } = useApi('/store/products?' + qs);
  if (!data || data.products.length === 0) return null;
  return (
    <section className="stack">
      <div className="spread"><div><h2>{title}</h2><span className="muted small">{sub}</span></div><Link to={to} className="small" style={{ fontWeight: 600 }}>See all →</Link></div>
      <div className="products row4">{data.products.map((p) => <ProductCard key={p.club.slug + p.id} p={p} located={data.located} />)}</div>
    </section>
  );
}

// The marketplace: every club's online stock in one catalogue, for guests and signed-in players
// alike. Filters live in the URL so a search or filtered view can be shared and survives refresh.
// Which club fulfils an order is only decided at checkout (see Cart.jsx), never while browsing.
export default function Shop() {
  const [params, setParams] = useSearchParams();
  const { loc, label, openPicker } = useLocation2();
  const [limit, setLimit] = useState(PAGE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const f = {
    q: params.get('q') || '', sport: params.get('sport') || '', category: params.get('category') || '',
    brand: params.get('brand') || '', level: params.get('level') || '', sort: params.get('sort') || '',
    min: params.get('min') || '', max: params.get('max') || ''
  };
  const set = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) (v ? next.set(k, v) : next.delete(k));
    setParams(next, { replace: true });
    setLimit(PAGE);
  };
  const qs = new URLSearchParams({
    limit: String(limit),
    ...(loc && { lat: String(loc.lat), lng: String(loc.lng) }),
    ...(f.q && { q: f.q }), ...(f.sport && { sport: f.sport }), ...(f.category && { category: f.category }),
    ...(f.brand && { brand: f.brand }), ...(f.level && { level: f.level }), ...(f.sort && { sort: f.sort }),
    ...(f.min && { minPrice: String(Math.round(Number(f.min) * 100)) }),
    ...(f.max && { maxPrice: String(Math.round(Number(f.max) * 100)) })
  }).toString();
  const { data, error } = useApi(`/store/products?${qs}`);
  const active = ['sport', 'category', 'level', 'brand', 'min', 'max'].filter((k) => f[k]);
  if (!loc) return <LocationGate />;
  const landing = !f.q && active.length === 0 && !f.sort;
  const BUDGET = { US: ['$35', 3500], GB: ['£30', 3000], CA: ['C$45', 4500], AU: ['A$50', 5000], IN: ['₹2,500', 250000] }[loc?.country || 'IN'] || ['₹2,500', 250000];
  const activeCurrency = data?.products?.[0]?.currency || { IN: 'INR', US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD' }[loc?.country] || 'INR';
  const sym = currencySymbol(activeCurrency);

  return (
    <>
      {landing && (
        <>
          <section className="banner-hero">
            <div className="stack" style={{ gap: 12, maxWidth: 520, position: 'relative', zIndex: 1 }}>
              <span className="eyebrow">Pro-shop stock, online</span>
              <h1>Gear up with what’s on your club’s shelf.</h1>
              <span>Live stock from clubs near you. Get it delivered the same day or pick it up free at the club.</span>
              <div className="row"><a href="#all" className="btn accent big">Shop all gear</a><Link to="/clubs" className="btn big" style={{ background: 'transparent', color: '#fff', borderColor: '#fff6' }}>Find your club</Link></div>
              <div className="hero-points"><span>⚡ Same-day delivery</span><span>🏷️ Free pickup</span><span>🎾 Stringing on any racquet</span></div>
            </div>
            <HeroArt />
          </section>

          <section className="stack">
            <h2>Shop by sport</h2>
            <div className="sport-tiles">
              {SPORTS.map((s) => (
                <button key={s} className="sport-tile" data-sport={s} onClick={() => set({ sport: s })}>
                  <Gear kind={SPORT_KIND[s]} className="tile-art" />
                  <span>{s}</span><small>Shop {s.toLowerCase()} →</small>
                </button>
              ))}
            </div>
          </section>

          {data?.categories?.length > 0 && (
            <section className="stack">
              <h2>Shop by category</h2>
              <div className="cat-row">
                {data.categories.map((c) => (
                  <button key={c} className="cat-bubble" onClick={() => set({ category: c })}>
                    <span className="cat-img" data-sport={SPORTS.find((x) => c.toLowerCase().includes(x.toLowerCase())) || 'Badminton'}><Gear product={{ category: c, sport: c }} /></span>
                    <span>{c}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <ProductRow title="New to the game" sub="Easy-to-play picks for beginners" query={{ level: 'Beginner', limit: 4 }} to="/store?level=Beginner" loc={loc} />
          <ProductRow title="Top-of-the-line" sub="Pro-level gear, highest price first" query={{ sort: 'price_desc', limit: 4 }} to="/store?sort=price_desc" loc={loc} />
          <ProductRow title={`Under ${BUDGET[0]}`} sub="Balls, grips and everyday essentials" query={{ maxPrice: BUDGET[1], sort: 'price_asc', limit: 4 }} to={`/store?max=${BUDGET[1] / 100}&sort=price_asc`} loc={loc} />

          {data?.brands?.length > 0 && (
            <section className="stack">
              <h2>Shop by brand</h2>
              <div className="brand-strip">{data.brands.map((b) => <button key={b} className="brand-chip" onClick={() => set({ brand: b })}>{b}</button>)}</div>
            </section>
          )}

          <section className="stack">
            <h2>Gear guides</h2>
            <div className="guides">
              {GUIDES.map((g) => (
                <Link key={g.title} to={g.to} className="guide" data-sport={g.sport}>
                  <div className="guide-art"><Gear kind={g.kind} /></div>
                  <div className="stack" style={{ gap: 6 }}>
                    <span className="eyebrow" style={{ color: 'var(--blue)' }}>{g.tag}</span>
                    <strong>{g.title}</strong>
                    <span className="muted small">{g.text}</span>
                    <span className="small" style={{ fontWeight: 600 }}>{g.cta} →</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          <section className="perks">
            <div><strong>Free pickup</strong><span>Reserve online, collect at the desk</span></div>
            <div><strong>Same-day delivery</strong><span>From a club near you, order by the cut-off</span></div>
            <div><strong>Expert stringing</strong><span>Add stringing to any racquet</span></div>
            <div><strong>Easy returns</strong><span>Return within your club’s window</span></div>
          </section>
        </>
      )}
      {!landing && (
        <div className="crumbs"><Link to="/store">Shop</Link>{f.sport && <> / <span>{f.sport}</span></>}{f.q && <> / <span>Search “{f.q}”</span></>}</div>
      )}
      <h2 id="all">{f.q ? `Results for “${f.q}”` : f.category ? f.category : f.sport ? `${f.sport} gear` : 'All gear'}</h2>

      <ErrorBox error={error} />
      <div className="store-layout">
        <aside className={'stack filters' + (filtersOpen ? ' open' : '')}>
          <h3>Skill level</h3>
          <div className="stack" style={{ gap: 4 }}>
            {['', ...(data?.levels || [])].map((l) => (
              <button key={l || 'all'} className={'linkbtn facet' + (f.level === l ? ' on' : '')} onClick={() => set({ level: l })}>{l || 'Any level'}</button>
            ))}
          </div>
          <h3>Category</h3>
          <div className="stack" style={{ gap: 4 }}>
            {['', ...(data?.categories || [])].map((c) => (
              <button key={c || 'all'} className={'linkbtn facet' + (f.category === c ? ' on' : '')} onClick={() => set({ category: c })}>{c || 'Everything'}</button>
            ))}
          </div>
          <h3>Brand</h3>
          <div className="stack" style={{ gap: 4 }}>
            {['', ...(data?.brands || [])].map((b) => (
              <button key={b || 'all'} className={'linkbtn facet' + (f.brand === b ? ' on' : '')} onClick={() => set({ brand: b })}>{b || 'All brands'}</button>
            ))}
          </div>
          <h3>Price</h3>
          <div className="row" style={{ gap: 6 }}>
            <input className="input" type="number" min="0" inputMode="decimal" aria-label="Minimum price" placeholder={data ? String(Math.floor(data.priceMinCents / 100)) : 'Min'} value={f.min} onChange={(e) => set({ min: e.target.value })} />
            <span className="muted">–</span>
            <input className="input" type="number" min="0" inputMode="decimal" aria-label="Maximum price" placeholder={data ? String(Math.ceil(data.priceMaxCents / 100)) : 'Max'} value={f.max} onChange={(e) => set({ max: e.target.value })} />
          </div>
        </aside>

        <section className="stack">
          <div className="spread" style={{ flexWrap: 'wrap', gap: 10 }}>
            <span className="muted">{data ? `${data.total} product${data.total === 1 ? '' : 's'}` : 'Loading…'}{f.q ? ` for “${f.q}”` : ''}{data?.located && data.clubsNearby > 0 ? ` from ${data.clubsNearby} club${data.clubsNearby === 1 ? '' : 's'} near you` : ''}</span>
            <div className="row" style={{ gap: 8 }}>
              <button type="button" className="btn small filters-toggle" onClick={() => setFiltersOpen((o) => !o)}>Filters{active.length ? ` (${active.length})` : ''}</button>
              <select aria-label="Sort" value={f.sort} onChange={(e) => set({ sort: e.target.value })}>
                {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          {active.length > 0 && (
            <div className="chips">
              {active.map((k) => (
                <button key={k} className="chip on" onClick={() => set({ [k]: '' })}>
                  {k === 'min' ? `From ${sym}${f.min}` : k === 'max' ? `Up to ${sym}${f.max}` : f[k]} ✕
                </button>
              ))}
              <button className="linkbtn" onClick={() => set({ category: '', level: '', brand: '', min: '', max: '', sport: '' })}>Clear all</button>
            </div>
          )}
          {!data ? <Loading what="Loading the shop" /> : data.located && data.clubsNearby === 0 ? (
            <Empty>
              <strong>No clubs deliver or hold stock near {label} yet.</strong><br />
              {data.nearest && <>The nearest is {data.nearest.name} in {data.nearest.city}, about {dist(data.nearest.distanceMi, data.nearest.country, 0)} away.<br /></>}
              <button className="btn" style={{ marginTop: 10 }} onClick={openPicker}>Try another pincode</button>
            </Empty>
          ) : data.products.length === 0 ? <Empty>Nothing matches. Try another search or clear a filter.</Empty> : (
            <>
              <div className="products">
                {data.products.map((p) => <ProductCard key={p.club.slug + p.id} p={p} located={data.located} />)}
              </div>
              {data.products.length < data.total && <button className="btn block" onClick={() => setLimit((n) => n + PAGE)}>Show more ({data.total - data.products.length} left)</button>}
            </>
          )}
        </section>
      </div>
    </>
  );
}

// Find a specific club's own pro shop.
export function ClubFinder() {
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const { loc } = useLocation2();
  const { data: all, error } = useApi('/store/clubs?q=' + encodeURIComponent(q) + (loc ? `&lat=${loc.lat}&lng=${loc.lng}` : ''));
  const cities = [...new Set((all || []).map((c) => (c.city || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const activeCity = cities.includes(city) ? city : '';
  const data = all && (activeCity ? all.filter((c) => (c.city || '').trim() === activeCity) : all);
  return (
    <>
      <section className="hero">
        <div className="stack" style={{ gap: 6 }}>
          <h1>Clubs on Armerd</h1>
          <span style={{ color: '#c9ccd3' }}>Shop one club’s pro shop, or <Link to="/store" style={{ color: 'var(--accent)' }}>browse everything</Link>.</span>
        </div>
        <input className="input" style={{ maxWidth: 340, minHeight: 48 }} type="search" aria-label="Find a club" placeholder="Club name or city" value={q} onChange={(e) => setQ(e.target.value)} />
      </section>
      <section className="stack">
        <ErrorBox error={error} />
        {cities.length > 1 && (
          <div className="chips">
            <button className={'chip ' + (activeCity === '' ? 'on' : '')} onClick={() => setCity('')}>All cities</button>
            {cities.map((c) => <button key={c} className={'chip ' + (activeCity === c ? 'on' : '')} onClick={() => setCity(c)}>{c}</button>)}
          </div>
        )}
        {!data ? <Loading /> : data.length === 0 ? <Empty>No clubs match{q ? ` “${q}”` : activeCity ? ` in ${activeCity}` : ''}.</Empty> : (
          <div className="grid g3">
            {data.map((c) => (
              <Link key={c.id} to={'/store/' + c.slug} className="card pad stack" style={{ textDecoration: 'none', color: 'var(--ink)', gap: 6, opacity: c.orderable === false ? 0.6 : 1 }}>
                <h2>{c.name}</h2>
                <span className="muted">{c.city}</span>
                {c.addressLine && <span className="small muted">{c.addressLine}</span>}
                <span className="small">{c.sports.join(' · ')}</span>
                {c.distanceMi != null && <span className={'ship-badge' + (c.sameDay ? ' fast' : '')}>{c.orderable ? `${dist(c.distanceMi, c.country, c.distanceMi < 10 ? 1 : 0)} away · ${c.sameDay ? 'same-day delivery · ' : ''}free pickup` : `${dist(c.distanceMi, c.country, 0)} away · outside your area`}</span>}
              </Link>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
