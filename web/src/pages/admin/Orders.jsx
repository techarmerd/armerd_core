import { useState } from 'react';
import { dist } from '../../units.js';
import { Link, useSearchParams } from 'react-router-dom';
import { api, post, askReason, downloadCsv } from '../../api.js';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Empty, StatusPill, Pill, Timeline, orderSteps, useAction, useToast } from '../../components/ui.jsx';
import { money, when, titleCase } from '../../format.js';

function AdminOrder({ id, onChanged }) {
  const { data: o, reload } = useApi('/admin/orders/' + id);
  const [note, setNote] = useState('');
  const act = useAction();
  const can = useCan();
  if (!o) return <Loading />;
  const open = ['NEW', 'PICKING', 'READY', 'SHIPPED'].includes(o.status);
  const needsPay = o.paymentStatus === 'PENDING' && o.status === 'READY';

  const run = (label, fn) => act.run(async () => {
    const reason = askReason(label + ' ' + o.number);
    if (!reason) return;
    await fn(reason);
    await reload(); onChanged(label + ' · done');
  });
  const advance = () => run('Advance', (reason) => post(`/admin/orders/${o.id}/advance`, { reason, ...(needsPay && { collectWith: 'CARD' }) }, { reason }));
  const cancel = () => run('Cancel and refund', (reason) => post(`/admin/orders/${o.id}/cancel`, { reason }, { reason }));
  const addNote = () => act.run(async () => { await api(`/admin/orders/${o.id}/note`, { method: 'POST', body: { message: note } }); setNote(''); await reload(); });

  return (
    <div className="card pad stack">
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div className="stack" style={{ gap: 2 }}><span className="mono small muted">{o.number} · {o.club.name} · {when(o.createdAt)}</span><h2 style={{ fontSize: 21 }}>{o.customerName}</h2><span className="small muted">{[o.customer?.email, o.customer?.phone].filter(Boolean).join(' · ')}</span></div>
        <StatusPill status={o.status} label={o.statusLabel} />
      </div>
      {o.lines.map((l) => <div key={l.id} className="kv small"><span>{l.qty} × {l.name}</span><span>{money(l.qty * l.unitCents, o.club.currency)}</span></div>)}
      {o.discountCents > 0 && <div className="kv small" style={{ color: 'var(--lime-ink)' }}><span>Discount{o.discountLabel ? ` (${o.discountLabel})` : ''}</span><span>−{money(o.discountCents, o.club.currency)}</span></div>}
      {o.shipCents > 0 && <div className="kv small"><span>Shipping</span><span>{money(o.shipCents, o.club.currency)}</span></div>}
      {o.taxCents > 0 && <div className="kv small"><span>Tax</span><span>{money(o.taxCents, o.club.currency)}</span></div>}
      {o.storeCreditCents > 0 && <div className="kv small" style={{ color: 'var(--lime-ink)' }}><span>Store credit</span><span>−{money(o.storeCreditCents, o.club.currency)}</span></div>}
      <div className="kv"><strong>Total</strong><strong>{money(o.totalCents, o.club.currency)}</strong></div>
      <span className="small muted">{titleCase(o.paymentMethod)} · {titleCase(o.paymentStatus)} · Armerd fee {money(o.feeCents, o.club.currency)}</span>
      <Timeline steps={orderSteps(o)} />
      {o.delivery && (
        <div className="card pad stack" style={{ background: '#faf9f5', gap: 4 }}>
          <div className="spread"><strong>Delivery</strong><Pill tone={['FAILED'].includes(o.delivery.status) ? 'warn' : o.delivery.status === 'DELIVERED' ? 'lime' : ''}>{titleCase(o.delivery.status)}</Pill></div>
          <span className="small">{o.delivery.rider?.user?.name ? 'Rider ' + o.delivery.rider.user.name : 'No rider yet'} · to {o.delivery.dropArea} · {dist(o.delivery.soloMiles, o.delivery.country)}</span>
          {o.delivery.failedReason && <span className="small" style={{ color: '#b3261e' }}>Failed: {titleCase(o.delivery.failedReason)}{o.delivery.failedNote ? ' · ' + o.delivery.failedNote : ''}</span>}
          <Link className="small" to="/admin/delivery?tab=deliveries">Open in Delivery →</Link>
        </div>
      )}
      <h3>History</h3>
      {o.events.map((e) => <div key={e.id} className="kv small"><span>{e.message}</span><span className="muted">{e.actorName || titleCase(e.actorKind)} · {when(e.createdAt)}</span></div>)}
      {can('orders') && <div className="row"><input className="input" style={{ flex: 1 }} aria-label="Internal note" placeholder="Add a note to the order history" value={note} onChange={(e) => setNote(e.target.value)} /><button className="btn" disabled={note.length < 2 || act.busy} onClick={addNote}>Add note</button></div>}
      <ErrorBox error={act.error} />
      {open && can('orders') && (
        <div className="stack" style={{ gap: 8 }}>
          <span className="small muted">Acting for the club. Your reason is logged and shown in the club’s activity.</span>
          <div className="row">
            {o.status !== 'SHIPPED' || o.fulfilment === 'SHIP' ? <button className="btn primary" disabled={act.busy} onClick={advance}>Move to next step{needsPay ? ' (collect by card)' : ''}</button> : null}
            {(o.status !== 'SHIPPED' || ['FAILED', 'CANCELLED'].includes(o.delivery?.status)) && <button className="btn danger" disabled={act.busy} onClick={cancel}>Cancel &amp; refund</button>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Orders() {
  const [params, setParams] = useSearchParams();
  const late = params.get('late') === '1';
  const returns = params.get('returns') === '1';
  const [q, setQ] = useState(params.get('q') || '');
  const [f, setF] = useState({ status: '', country: '', channel: '', fulfilment: '', from: '', to: '' });
  const [selId, setSelId] = useState(null);
  const qs = new URLSearchParams({ ...(late && { late: '1' }), ...(returns && { returns: '1' }), ...(q && { q }), ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) }).toString();
  const { data, error, reload } = useApi('/admin/orders?' + qs);
  const markets = useApi('/admin/markets');
  const exp = useAction();
  const [toast, showToast] = useToast();
  const filter = (k) => setParams(k ? { [k]: '1' } : {});
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <div className="page-head"><div><div className="sub">Every order on every club, each in its club’s currency</div><h1>All orders</h1></div>
        <div className="row">
          <input className="input" style={{ width: 260 }} type="search" aria-label="Search orders" placeholder="Order number, customer or club" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn" disabled={exp.busy} onClick={() => exp.run(() => downloadCsv('/admin/orders?format=csv&' + qs, 'armerd-orders.csv'))}>Export CSV</button>
        </div></div>
      <div className="chips">
        <button className={'chip ' + (!late && !returns ? 'on' : '')} onClick={() => filter(null)}>All</button>
        <button className={'chip ' + (late ? 'on' : '')} onClick={() => filter('late')}>Past SLA</button>
        <button className={'chip ' + (returns ? 'on' : '')} onClick={() => filter('returns')}>Open returns</button>
      </div>
      <div className="filters-row">
        <select aria-label="Status" value={f.status} onChange={set('status')}><option value="">Any status</option>{['NEW', 'PICKING', 'READY', 'SHIPPED', 'COMPLETED', 'CANCELLED'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</select>
        <select aria-label="Country" value={f.country} onChange={set('country')}><option value="">All countries</option>{(markets.data || []).map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}</select>
        <select aria-label="Channel" value={f.channel} onChange={set('channel')}><option value="">Online and POS</option><option value="ONLINE">Online</option><option value="POS">In store (POS)</option></select>
        <select aria-label="Fulfilment" value={f.fulfilment} onChange={set('fulfilment')}><option value="">Any fulfilment</option><option value="PICKUP">Pickup</option><option value="SHIP">Delivery</option><option value="IN_STORE">In store</option></select>
        <label className="small muted">From <input type="date" value={f.from} onChange={set('from')} /></label>
        <label className="small muted">To <input type="date" value={f.to} onChange={set('to')} /></label>
        {(Object.values(f).some(Boolean)) && <button className="linkbtn" onClick={() => setF({ status: '', country: '', channel: '', fulfilment: '', from: '', to: '' })}>Clear filters</button>}
      </div>
      <ErrorBox error={exp.error} />
      <ErrorBox error={error} />
      {!data ? <Loading /> : (
        <div className="split">
          <div className="card table-wrap">
            {data.length === 0 && <Empty>No orders match.</Empty>}
            {data.length > 0 && (
              <table className="t">
                <thead><tr><th>Order</th><th>Club</th><th>Customer</th><th className="num">Total</th><th className="num">Commission</th><th>Status</th></tr></thead>
                <tbody>{data.map((o) => (
                  <tr key={o.id} className={'clickable ' + (selId === o.id ? 'selected' : '')} onClick={() => setSelId(o.id)}>
                    <td className="mono"><button className="linkbtn mono" onClick={() => setSelId(o.id)}>{o.number}</button><div className="small muted">{when(o.createdAt)}</div></td>
                    <td>{o.club.name}</td>
                    <td>{o.customerName}</td>
                    <td className="num">{money(o.totalCents, o.club.currency)}</td>
                    <td className="num">{o.channel === 'ONLINE' && o.feeCents > 0 ? <>{money(o.feeCents, o.club.currency)}<div className="small muted">{(o.commissionBps / 100).toFixed(2)}% · {o.fulfilment === 'SHIP' ? 'delivery' : 'pickup'}</div></> : <span className="muted">—</span>}</td>
                    <td><span className="row" style={{ gap: 4 }}><StatusPill status={o.status} label={o.statusLabel} />{o.late && <Pill tone="warn">Late</Pill>}</span></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </div>
          {selId ? <AdminOrder key={selId} id={selId} onChanged={(m) => { showToast(m); reload(); }} /> : <div className="card pad muted">Pick an order to see its history and step in.</div>}
        </div>
      )}
      {toast}
    </>
  );
}
