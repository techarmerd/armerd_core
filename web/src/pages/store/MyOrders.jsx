import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApi, Loading, ErrorBox, Empty, StatusPill } from '../../components/ui.jsx';
import { CancelOrderModal, useReorder } from '../../components/OrderActions.jsx';
import { Tabs } from '../admin/adminKit.jsx';
import { money, when } from '../../format.js';

const PAGE = 15;

// All of a player's orders: tabs, search, club filter and paging, with the right action on each row.
export default function MyOrders() {
  const [params, setParams] = useSearchParams();
  const tab = ['open', 'past', 'cancelled', 'returns'].includes(params.get('tab')) ? params.get('tab') : 'all';
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [club, setClub] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [cancelling, setCancelling] = useState(null);
  const [notice, setNotice] = useState('');
  const { reorder, busy: reordering, error: reorderError, toast } = useReorder();
  useEffect(() => { const t = setTimeout(() => { setDq(q); setLimit(PAGE); }, 250); return () => clearTimeout(t); }, [q]);
  const qs = new URLSearchParams({ tab, limit: String(limit), ...(dq && { q: dq }), ...(club && { club }) }).toString();
  const { data, error, reload } = useApi('/me/orders?' + qs);

  const counts = data?.counts;
  const filtered = !!(dq || club);
  return (
    <>
      <div className="page-head"><div><h1>Your orders</h1><span className="muted">Track, cancel, reorder or return.</span></div></div>
      <Tabs value={tab} onChange={(k) => { setParams(k === 'all' ? {} : { tab: k }); setLimit(PAGE); }}
        tabs={[['all', 'All', counts?.all], ['open', 'In progress', counts?.open], ['past', 'Delivered & collected', counts?.past], ['cancelled', 'Cancelled', counts?.cancelled], ['returns', 'Returns', counts?.returns]]} />
      <div className="filters-row">
        <input className="input" style={{ width: 280 }} type="search" aria-label="Search your orders" placeholder="Order number, item or club" value={q} onChange={(e) => setQ(e.target.value)} />
        {data?.clubs?.length > 1 && <select aria-label="Club" value={club} onChange={(e) => { setClub(e.target.value); setLimit(PAGE); }}><option value="">All clubs</option>{data.clubs.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>}
        {filtered && <button className="linkbtn" onClick={() => { setQ(''); setClub(''); }}>Clear</button>}
      </div>
      {notice && <div className="banner info" role="status">{notice}</div>}
      <ErrorBox error={error || reorderError} />
      {!data ? <Loading /> : data.orders.length === 0 ? (
        <Empty>{counts?.all === 0 ? <>No orders yet. <Link to="/store">Start shopping</Link></> : 'No orders match.'}</Empty>
      ) : (
        <section className="card">
          {data.orders.map((o) => (
            <div key={o.id} className="orderrow">
              <Link to={'/me/orders/' + o.id} className="orderrow-main">
                <span className="stack" style={{ gap: 2 }}>
                  <strong><span className="mono">{o.number}</span> · {o.club.name}</strong>
                  <span className="muted small">{o.lines.map((l) => `${l.qty} × ${l.name}`).join(', ')}</span>
                  <span className="small muted">{when(o.createdAt)} · {o.fulfilment === 'SHIP' ? 'Delivery' : o.fulfilment === 'PICKUP' ? 'Pickup' : 'In store'}</span>
                </span>
                <span className="stack" style={{ gap: 4, alignItems: 'flex-end' }}><StatusPill status={o.status} label={o.statusLabel} /><span className="small">{money(o.totalCents, o.club.currency)}</span></span>
              </Link>
              <div className="orderrow-actions">
                <Link className="btn small" to={'/me/orders/' + o.id}>{['NEW', 'PICKING', 'READY', 'SHIPPED'].includes(o.status) ? 'Track' : 'Details'}</Link>
                {o.cancel?.ok && <button className="btn small danger" onClick={() => setCancelling(o)}>Cancel</button>}
                {o.channel === 'ONLINE' && o.status === 'COMPLETED' && <Link className="btn small" to={'/me/orders/' + o.id + '#return'}>Return</Link>}
                {o.channel === 'ONLINE' && <button className="btn small" disabled={reordering} onClick={() => reorder(o.id)}>Reorder</button>}
              </div>
            </div>
          ))}
          {data.orders.length < data.total && <div style={{ padding: 14 }}><button className="btn block" onClick={() => setLimit((n) => n + PAGE)}>Show more ({data.total - data.orders.length} left)</button></div>}
        </section>
      )}
      <CancelOrderModal order={cancelling} open={!!cancelling} onClose={() => setCancelling(null)} onCancelled={(o) => { setCancelling(null); setNotice(`${o.number} was cancelled.${o.paymentStatus === 'REFUNDED' ? ' Your refund is on its way.' : ''}`); reload(); }} />
      {toast}
    </>
  );
}
