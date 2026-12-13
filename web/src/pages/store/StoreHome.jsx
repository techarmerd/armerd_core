import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { assetUrl } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Empty } from '../../components/ui.jsx';
import { money, setCurrency } from '../../format.js';
import { Gear } from '../../components/Gear.jsx';
import { useLocation2, reachMessage } from '../../location.jsx';
import { useMarketplace } from '../../marketplace.jsx';

export default function StoreHome() {
  const { slug } = useParams();
  const { memberships } = useAuth();
  const { modules: mods = {} } = useMarketplace();
  const membersOn = !!mods.members;
  const [sport, setSport] = useState('');
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const qs = new URLSearchParams({ ...(sport && { sport }), ...(category && { category }), ...(q && { q }) }).toString();
  const { data, error } = useApi(`/store/${slug}?${qs}`);
  const all = useApi(`/store/${slug}`);
  const { loc, openPicker } = useLocation2();
  const reach = useApi(loc ? `/store/${slug}/reach?lat=${loc.lat}&lng=${loc.lng}` : null);
  if (error) return <ErrorBox error={error} />;
  if (!data || !all.data) return <Loading what="Opening the store" />;
  const { club, status } = data;
  setCurrency(club.currency);
  const member = memberships?.find((m) => m.club.slug === slug);

  return (
    <>
      <section className="hero">
        <div className="stack" style={{ gap: 6 }}>
          <span style={{ color: '#c9ccd3' }}>{club.city}{club.addressLine ? ' · ' + club.addressLine : ''}{club.phone ? ' · ' + club.phone : ''}</span>
          <h1>{club.name} pro shop</h1>
          <span style={{ color: '#c9ccd3' }}>Free pickup at the desk · same-day delivery nearby{data.stringingPriceCents ? ` · stringing ${money(data.stringingPriceCents)}` : ''}</span>
        </div>
        {membersOn && (member?.isMember
          ? <span className="pill" style={{ background: 'var(--accent)', color: 'var(--ink)', fontSize: 14, padding: '8px 14px' }}>Member {member.memberNo} · charge to account available</span>
          : <Link to="/me/account" className="btn accent">Link your membership</Link>)}
      </section>
      {status && !status.accepting && <div className="banner"><strong>{club.name} has paused online orders.</strong> {status.pauseNote || 'Please check back soon.'}</div>}
      {status?.accepting && status.closedToday && <div className="banner info">Closed today{status.closedNote ? ` (${status.closedNote})` : ''}: no same-day delivery. Pickup orders are ready next time the club opens.</div>}
      {status?.accepting && !status.closedToday && status.deliveryCutoff && status.deliveryReason && <div className="banner info">{status.deliveryReason}</div>}
      {!loc && <div className="banner info">Set your location to see if you can order from {club.name}. <button type="button" className="linkbtn" onClick={openPicker}>Set location</button></div>}
      {reachMessage(club, reach.data) && <div className="banner">{reachMessage(club, reach.data)} <Link to="/store">Shop near me</Link></div>}
      <div className="store-layout">
        <aside className="stack">
          <input className="input" type="search" aria-label="Search this store" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
          <h3>Sport</h3>
          <div className="chips">{['', ...club.sports].map((s) => <button key={s || 'all'} className={'chip ' + (sport === s ? 'on' : '')} onClick={() => setSport(s)}>{s || 'All'}</button>)}</div>
          <h3>Category</h3>
          <div className="stack" style={{ gap: 4 }}>
            {['', ...all.data.categories].map((c) => (
              <button key={c || 'all'} className="linkbtn" style={{ textAlign: 'left', color: category === c ? 'var(--ink)' : 'var(--muted)', fontWeight: category === c ? 600 : 400, textDecoration: 'none' }} onClick={() => setCategory(c)}>{c || 'Everything'}</button>
            ))}
          </div>
        </aside>
        <section className="stack">
          <span className="muted">{data.products.length} products</span>
          {data.products.length === 0 && <Empty>Nothing here yet. Try another sport or category.</Empty>}
          <div className="products">
            {data.products.map((p) => (
              <Link key={p.id} to={`/store/${slug}/p/${p.id}`} className="pcard">
                <div className="pimg" data-sport={p.sport}>
                  {p.image ? <img className="shot" src={assetUrl(p.image)} alt={`${p.brand || ''} ${p.name}`.trim()} loading="lazy" /> : <Gear product={p} />}
                  {p.sale && <span className="sale-tag">{p.sale}</span>}
                  <span className="tag">{p.inStock <= 0 ? 'Sold out' : p.inStock <= 3 ? `Only ${p.inStock} left` : p.allowStringing ? 'Stringing available' : p.sport}</span>
                </div>
                <span className="muted small">{p.brand} · {p.category}</span>
                <strong style={{ fontWeight: 600 }}>{p.name}</strong>
                <span className="small muted">{Object.entries(p.options).map(([k, v]) => `${v.length} ${k}${v.length > 1 ? 's' : ''}`).join(' · ')}</span>
                <span style={{ fontWeight: 600 }}>{Object.keys(p.options).length ? 'From ' : ''}{money(p.fromCents)}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
