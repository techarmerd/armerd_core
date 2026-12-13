import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { post } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useCart } from '../../cart.jsx';
import { useLocation2 } from '../../location.jsx';
import { useApi, Loading, ErrorBox, Pill, StatusPill } from '../../components/ui.jsx';
import { CancelOrderModal, useReorder } from '../../components/OrderActions.jsx';
import { ClubContact } from '../../components/ClubInfo.jsx';
import { ProductCard, Gear } from '../../components/Gear.jsx';
import { money, when, titleCase, setCurrency } from '../../format.js';
import { useMarketplace } from '../../marketplace.jsx';

const OPEN = ['NEW', 'PICKING', 'READY', 'SHIPPED'];

// The player's home: what needs doing now (collect, track, cancel), what's coming, and things to buy again.
export default function PlayerDashboard() {
  const { user } = useAuth();
  const { modules: mods = {} } = useMarketplace();
  const membersOn = !!mods.members;
  const { loc, openPicker } = useLocation2();
  const { cart, add, count } = useCart();
  const nav = useNavigate();
  const orders = useApi('/me/orders?limit=30');
  const acct = useApi('/me/memberships');
  const again = useApi('/me/reorder-items?limit=6');
  const notes = useApi('/me/notifications?limit=5');
  const picks = useApi(loc ? `/store/products?limit=8&lat=${loc.lat}&lng=${loc.lng}${loc.country ? '&country=' + loc.country : ''}` : null);
  const [cancelling, setCancelling] = useState(null);
  const [notice, setNotice] = useState('');
  const { reorder, busy: reordering, toast } = useReorder();
  const err = orders.error || acct.error;
  if (err) return <ErrorBox error={err} />;
  if (!orders.data || !acct.data) return <Loading what="Loading your dashboard" />;

  const all = orders.data.orders;
  const open = all.filter((o) => OPEN.includes(o.status));
  const ready = open.filter((o) => o.status === 'READY' && o.fulfilment === 'PICKUP');
  const inTransit = open.filter((o) => !ready.includes(o));
  const recent = all.filter((o) => o.status === 'COMPLETED' && o.channel === 'ONLINE').slice(0, 3);
  const returns = all.flatMap((o) => (o.returns || []).map((r) => ({ ...r, order: o }))).filter((r) => ['REQUESTED', 'RECEIVED'].includes(r.status));
  const members = membersOn ? acct.data.memberships.filter((m) => m.isMember) : [];
  const currencies = [...new Set(members.map((m) => m.club.currency))];
  const owed = members.reduce((s, m) => s + (m.balanceCents || 0), 0);
  const creditRows = acct.data.memberships.filter((m) => (m.storeCreditCents || 0) > 0);
  const credit = creditRows.reduce((s, m) => s + (m.storeCreditCents || 0), 0);
  const creditCurrencies = [...new Set(creditRows.map((m) => m.club.currency))];
  const cur = membersOn && owed > 0 ? (currencies[0] || 'INR') : (creditCurrencies[0] || currencies[0] || 'INR');
  const multiCur = membersOn && owed > 0 ? currencies.length > 1 : creditCurrencies.length > 1;
  const jobs = acct.data.stringJobs;
  const unread = notes.data?.unread || 0;

  const addToCart = (l) => {
    const existing = cart.lines.filter((c) => c.clubSlug === l.clubSlug && c.variantId === l.variantId).reduce((s, c) => s + c.qty, 0);
    if (l.inStock != null && existing >= l.inStock) { setNotice(`You already have all ${l.inStock} available of ${l.name} in your cart.`); return; }
    add(l.clubSlug, l.clubName, { variantId: l.variantId, qty: 1, maxStock: l.inStock, name: l.name, brand: l.brand, options: l.options, priceCents: l.priceCents });
    setNotice(`${l.name} added to your cart.`);
  };

  return (
    <>
      <div className="page-head">
        <div><h1>Hi {user.name?.split(' ')[0] || 'there'}</h1><span className="muted">{membersOn ? 'Your orders, racquets and club accounts in one place.' : 'Your orders, racquets and favourite clubs in one place.'}</span></div>
        <Link to="/store" className="btn primary">Keep shopping</Link>
      </div>
      {notice && <div className="banner info" role="status">{notice} <Link to="/cart">View cart</Link></div>}

      {/* Needs you now */}
      {ready.map((o) => (
        <section key={o.id} className="card pad stack ready-card">
          <div className="spread" style={{ flexWrap: 'wrap', gap: 10 }}>
            <div className="stack" style={{ gap: 2 }}><span className="eyebrow" style={{ color: 'var(--lime-ink)' }}>Ready for pickup</span><h2>{o.number} at {o.club.name}</h2><span className="muted small">{o.lines.map((l) => `${l.qty} × ${l.name}`).join(', ')}{o.paymentStatus === 'PENDING' ? ` · pay ${money(o.totalCents, o.club.currency)} at the desk` : ''}</span></div>
            <div className="row"><Link className="btn" to={'/me/orders/' + o.id}>View order</Link>{o.cancel?.ok && <button className="btn" onClick={() => setCancelling(o)}>Cancel</button>}</div>
          </div>
          {o.pickupCode && <div className="pickup-code" aria-label={'Pickup code ' + o.pickupCode}>{o.pickupCode.replace(/(\d{3})(\d{3})/, '$1 $2')}<span className="small muted"> · show this at the desk</span></div>}
          <ClubContact club={o.club} compact />
        </section>
      ))}
      {count > 0 && (
        <section className="card pad spread" style={{ flexWrap: 'wrap', gap: 10 }}>
          <span><strong>You left {count} item{count === 1 ? '' : 's'} in your cart</strong><span className="muted small"> · {[...new Set(cart.lines.map((l) => l.clubName))].join(', ')}</span></span>
          <Link className="btn primary" to="/cart">Go to cart</Link>
        </section>
      )}

      <div className="grid g4 stats">
        <Link to="/me/orders?tab=open" className="card pad stat"><span className="muted small">Orders in progress</span><strong>{open.length}</strong></Link>
        <Link to="/me/account" className="card pad stat"><span className="muted small">Racquets being strung</span><strong>{jobs.length}</strong></Link>
        <Link to="/me/orders?tab=returns" className="card pad stat"><span className="muted small">Returns open</span><strong>{returns.length}</strong></Link>
        <Link to="/me/account?tab=clubs" className="card pad stat"><span className="muted small">{membersOn && owed > 0 ? 'On your club account' : 'Store credit'}</span><strong>{multiCur ? `${(membersOn && owed > 0 ? members : creditRows).length} clubs` : money(membersOn && owed > 0 ? owed : credit, cur)}</strong></Link>
      </div>

      <div className="grid g2">
        <section className="card">
          <div className="card-head"><h2>Your orders</h2><Link to="/me/orders" className="small">All orders</Link></div>
          {open.length === 0 && recent.length === 0 && <div className="empty">No orders yet. <Link to="/store">Find something new</Link></div>}
          {inTransit.map((o) => (
            <div key={o.id} className="orderrow">
              <Link to={'/me/orders/' + o.id} className="orderrow-main">
                <span className="stack" style={{ gap: 2 }}><strong><span className="mono">{o.number}</span> · {o.club.name}</strong><span className="muted small">{o.lines.map((l) => `${l.qty} × ${l.name}`).join(', ')}</span></span>
                <span className="stack" style={{ gap: 4, alignItems: 'flex-end' }}><StatusPill status={o.status} label={o.statusLabel} /><span className="small">{money(o.totalCents, o.club.currency)}</span></span>
              </Link>
              <div className="orderrow-actions"><Link className="btn small" to={'/me/orders/' + o.id}>Track</Link>{o.cancel?.ok && <button className="btn small danger" onClick={() => setCancelling(o)}>Cancel</button>}</div>
            </div>
          ))}
          {recent.length > 0 && <div className="subhead">Recently delivered</div>}
          {recent.map((o) => (
            <div key={o.id} className="orderrow">
              <Link to={'/me/orders/' + o.id} className="orderrow-main">
                <span className="stack" style={{ gap: 2 }}><strong><span className="mono">{o.number}</span> · {o.club.name}</strong><span className="muted small">{o.lines.map((l) => `${l.qty} × ${l.name}`).join(', ')}</span></span>
                <span className="small muted">{when(o.createdAt)}</span>
              </Link>
              <div className="orderrow-actions"><button className="btn small" disabled={reordering} onClick={() => reorder(o.id)}>Reorder</button><Link className="btn small" to={'/me/orders/' + o.id + '#return'}>Return</Link></div>
            </div>
          ))}
        </section>

        <div className="stack">
          <section className="card">
            <div className="card-head"><h2>Notifications{unread > 0 && <> <Pill tone="blue">{unread} new</Pill></>}</h2><Link to="/me/notifications" className="small">See all</Link></div>
            {notes.data?.items.length === 0 && <div className="empty">Order updates show up here.</div>}
            {notes.data?.items.map((n) => (
              <button type="button" key={n.id} className={'listrow' + (n.readAt ? '' : ' on')} onClick={async () => { if (!n.readAt) await post('/me/notifications/read', { ids: [n.id] }); if (n.link) nav(n.link); else notes.reload(); }}>
                <span className="stack" style={{ gap: 2 }}><strong style={{ fontWeight: n.readAt ? 500 : 700 }}>{n.title}</strong>{n.body && <span className="muted small">{n.body}</span>}</span>
                <span className="small muted">{when(n.createdAt)}</span>
              </button>
            ))}
          </section>
          {(jobs.length > 0 || returns.length > 0) && (
            <section className="card">
              <div className="card-head"><h2>Racquets & returns</h2></div>
              {jobs.map((j) => (
                <div key={j.id} className="listrow" style={{ cursor: 'default' }}>
                  <span className="stack" style={{ gap: 2 }}><strong>{j.racquet}</strong><span className="muted small">{j.stringName} at {j.tension} · {j.club.name}</span></span>
                  <Pill tone={j.status === 'READY' ? 'lime' : ''}>{j.status === 'READY' ? 'Ready to collect' : titleCase(j.status)}</Pill>
                </div>
              ))}
              {returns.map((r) => (
                <Link key={r.id} to={'/me/orders/' + r.order.id} className="listrow" style={{ textDecoration: 'none' }}>
                  <span className="stack" style={{ gap: 2 }}><strong>Return on {r.order.number}</strong><span className="muted small">{r.order.club.name} · requested {when(r.createdAt)}</span></span>
                  <StatusPill status={r.status} />
                </Link>
              ))}
            </section>
          )}
        </div>
      </div>

      {membersOn && members.length > 0 && (
        <section className="card">
          <div className="card-head"><h2>Club accounts</h2><Link to="/me/account?tab=clubs" className="small">Manage</Link></div>
          {members.map((m) => (
            <div key={m.id} className="listrow" style={{ cursor: 'default' }}>
              <span className="stack" style={{ gap: 2 }}><strong>{m.club.name}</strong><span className="muted small">Member {m.memberNo}</span></span>
              <span className="stack" style={{ gap: 2, alignItems: 'flex-end' }}>
                <span>{money(m.balanceCents, m.club.currency)} owed · {money(Math.max(0, m.limitCents - m.balanceCents), m.club.currency)} available</span>
                {m.storeCreditCents > 0 && <span className="small muted">{money(m.storeCreditCents, m.club.currency)} store credit</span>}
              </span>
            </div>
          ))}
        </section>
      )}

      {again.data?.length > 0 && (
        <section className="stack">
          <div className="spread"><h2>Buy again</h2><span className="muted small">Things you’ve bought before, in stock now</span></div>
          <div className="products row4">
            {again.data.map((l) => (
              <div key={l.variantId} className="pcard">
                <Link to={`/store/${l.clubSlug}/p/${l.productId}`} className="pimg" data-sport={l.sport}><Gear product={l} /></Link>
                <span className="muted small">{l.brand} · {l.options || l.category}</span>
                <strong style={{ fontWeight: 600 }}>{l.name}</strong>
                <span style={{ fontWeight: 600 }}>{money(l.priceCents, l.currency)}</span>
                <span className="small muted">{l.clubName}</span>
                <button className="btn small" onClick={() => addToCart(l)}>Add to cart</button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="stack">
        <div className="spread"><h2>Picked for you</h2><Link to="/store" className="small">See everything</Link></div>
        {!loc && <div className="empty">Set your location to see gear near you. <button type="button" className="linkbtn" onClick={openPicker}>Set location</button></div>}
        {picks.data && <div className="products">{picks.data.products.map((p) => <ProductCard key={p.club.slug + p.id} p={p} located={picks.data.located} />)}</div>}
      </section>

      <CancelOrderModal order={cancelling} open={!!cancelling} onClose={() => setCancelling(null)} onCancelled={(o) => { setCancelling(null); setNotice(`${o.number} was cancelled.${o.paymentStatus === 'REFUNDED' ? ' Your refund is on its way.' : ''}`); orders.reload(); notes.reload(); }} />
      {toast}
    </>
  );
}
