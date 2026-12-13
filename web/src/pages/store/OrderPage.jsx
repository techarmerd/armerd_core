import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { post } from '../../api.js';
import { useApi, Loading, ErrorBox, StatusPill, Timeline, orderSteps, useAction, Field, Pill } from '../../components/ui.jsx';
import { money, when, titleCase, setCurrency } from '../../format.js';
import { CancelOrderModal, useReorder } from '../../components/OrderActions.jsx';
import { ClubContact } from '../../components/ClubInfo.jsx';

const REASONS = ['Wrong item or size', 'Arrived damaged', 'Defective', 'Changed my mind'];

// Opens a clean page with the return details and the club's instructions, ready to print and bring or send with the item.
function printReturnSlip(o, r) {
  const w = window.open('', '_blank', 'width=720,height=900');
  if (!w) return;
  const d = w.document;
  d.title = 'Return ' + r.number;
  d.body.style.cssText = 'font-family: system-ui, sans-serif; max-width: 640px; margin: 32px auto; padding: 0 20px; color: #15171c; line-height: 1.5';
  const add = (tag, text, css) => { const el = d.createElement(tag); el.textContent = text; if (css) el.style.cssText = css; d.body.appendChild(el); return el; };
  add('h1', 'Return slip ' + r.number, 'margin: 0 0 4px');
  add('div', 'Order ' + o.number + ' · ' + o.club.name, 'color: #5a5e66; margin-bottom: 16px');
  add('h3', 'Items being returned', 'margin: 16px 0 4px');
  for (const rl of r.lines || []) { const line = o.lines.find((x) => x.id === rl.orderLineId); add('div', rl.qty + ' × ' + (line?.name || 'Item')); }
  add('h3', 'Reason', 'margin: 16px 0 4px');
  add('div', r.reason);
  add('h3', 'Return to', 'margin: 16px 0 4px');
  add('div', [o.club.name, o.club.addressLine, o.club.phone].filter(Boolean).join('\n'), 'white-space: pre-line');
  if (o.club.returnInstructions) { add('h3', 'Instructions from the club', 'margin: 16px 0 4px'); add('div', o.club.returnInstructions, 'white-space: pre-line'); }
  add('div', 'Return window: ' + o.club.returnWindowDays + ' days. The club inspects the item before refunding.', 'margin-top: 24px; color: #5a5e66; font-size: 14px');
  w.focus();
  w.print();
}

// Where a delivery is and, once the rider has the parcel, the code to give them at the door.
function DeliveryCard({ o }) {
  const d = o.delivery;
  const rider = d.rider?.user?.name;
  const line = {
    PENDING: 'The club is getting your order ready. Armerd books a delivery partner as soon as it’s packed.',
    READY: 'Packed and waiting for an Armerd delivery partner.',
    ASSIGNED: `${rider || 'A delivery partner'} will collect it from ${o.club.name}.`,
    PICKED_UP: `${rider || 'Your rider'} has it and is on the way.`,
    DELIVERED: 'Delivered' + (d.deliveredAt ? ' ' + when(d.deliveredAt) : '') + '.',
    FAILED: 'We couldn’t deliver it. Armerd support will contact you to arrange another try or a refund.',
    CANCELLED: 'The delivery was cancelled. Armerd support will be in touch.'
  }[d.status] || '';
  return (
    <section className={'card pad stack ' + (o.deliveryCode ? 'code-card' : '')} aria-label="Delivery">
      <span className="eyebrow" style={o.deliveryCode ? { color: 'var(--lime-ink)' } : undefined}>Delivered by Armerd{rider && ['ASSIGNED', 'PICKED_UP'].includes(d.status) ? ' · ' + rider + (d.rider?.vehicle ? ' (' + titleCase(d.rider.vehicle) + ')' : '') : ''}</span>
      <span>{line}</span>
      {o.deliveryCode && (
        <>
          <div className="pickup-code">{o.deliveryCode.replace(/(\d{3})(\d{3})/, '$1 $2')}</div>
          <span>Your delivery code. Give it to the rider when they hand you the parcel; they need it to finish the delivery.</span>
          <span className="small muted">Don’t share it before the rider is at your door, and never with anyone who contacts you by message or phone.</span>
        </>
      )}
    </section>
  );
}

export default function OrderPage() {
  const { id } = useParams();
  const { data: o, error, reload } = useApi('/me/orders/' + id);
  const [returning, setReturning] = useState(false);
  const [sel, setSel] = useState({});
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState('');
  const [preferred, setPreferred] = useState('REFUND');
  const act = useAction();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const { reorder, busy: reordering, toast } = useReorder();
  const { hash } = useLocation();
  // /me/orders/:id#return (from the Orders list) opens the return form straight away
  useEffect(() => { if (hash === '#return' && o?.returnable?.length) setReturning(true); }, [hash, o]);

  if (error) return <ErrorBox error={error} />;
  if (!o) return <Loading />;
  setCurrency(o.club.currency);

  const submitReturn = () => act.run(async () => {
    const lines = Object.entries(sel).filter(([, q]) => q > 0).map(([orderLineId, qty]) => ({ orderLineId, qty }));
    await post(`/me/orders/${o.id}/returns`, { lines, reason, note, preferred });
    setReturning(false); setSel({}); await reload();
  });

  const pickupReady = o.fulfilment === 'PICKUP' && o.status === 'READY';

  return (
    <>
      <div className="page-head">
        <div><Link to="/me/orders" className="small">Your orders</Link><h1>Order <span className="mono">{o.number}</span></h1><span className="muted">{o.club.name} · placed {when(o.createdAt)}</span></div>
        <div className="row no-print"><StatusPill status={o.status} label={o.statusLabel} /></div>
      </div>
      <div className="row no-print" style={{ gap: 8 }}>
        {o.cancel?.ok && <button className="btn danger" onClick={() => setCancelOpen(true)}>Cancel order</button>}
        {o.channel === 'ONLINE' && <button className="btn" disabled={reordering} onClick={() => reorder(o.id)}>Order again</button>}
        <button className="btn" onClick={() => window.print()}>Print receipt</button>
      </div>
      {notice && <div className="banner info" role="status">{notice}</div>}
      {!o.cancel?.ok && o.cancel?.reason && <div className="banner">{o.cancel.reason}</div>}
      {pickupReady && o.pickupCode && (
        <section className="card pad stack code-card" aria-label="Your pickup code">
          <span className="eyebrow" style={{ color: 'var(--lime-ink)' }}>Ready for pickup · your code</span>
          <div className="pickup-code">{o.pickupCode.replace(/(\d{3})(\d{3})/, '$1 $2')}</div>
          <span>Show this code at the {o.club.name} desk{o.paymentStatus === 'PENDING' ? `, and pay ${money(o.totalCents)}` : ''}. The club needs it to hand your order over.</span>
          <span className="small muted">Keep it to yourself until you’re at the club. Anyone with this code can collect the order.</span>
        </section>
      )}
      {o.fulfilment === 'SHIP' && o.delivery && o.status !== 'CANCELLED' && <DeliveryCard o={o} />}
      {o.fulfilment === 'PICKUP' && o.channel === 'ONLINE' && ['NEW', 'PICKING'].includes(o.status) && <div className="banner info">Your 6-digit pickup code appears here when the order is ready. You’ll need it to collect.</div>}
      <div className="split">
        <div className="stack">
          {o.fulfilment === 'PICKUP' && !['CANCELLED', 'COMPLETED'].includes(o.status) && (
            <section className="card pad stack">
              <h2>Collect from {o.club.name}</h2>
              <ClubContact club={o.club} />
              {!o.club.addressLine && !o.club.phone && <span className="muted small">The club hasn’t added its address yet. Contact them through the shop to arrange pickup.</span>}
              <span className="small">At the desk, show your pickup code (it appears above once the order is ready). Order number: <strong className="mono">{o.number}</strong>.</span>
            </section>
          )}
          {o.fulfilment === 'SHIP' && o.shipAddress && (
            <section className="card pad stack">
              <h2>Delivering to</h2>
              <span>{o.shipAddress.line1}<br />{o.shipAddress.city} {o.shipAddress.postcode}{o.shipAddress.country ? ', ' + o.shipAddress.country : ''}</span>
              <span className="small muted">Sent by {o.club.name}{o.club.phone ? ' · ' + o.club.phone : ''}</span>
            </section>
          )}
          <section className="card pad stack">
            <h2>Progress</h2>
            <Timeline steps={orderSteps(o)} />
          </section>
          {o.stringJobs.length > 0 && (
            <section className="card pad stack">
              <h2>Stringing</h2>
              {o.stringJobs.map((j) => <div key={j.id} className="kv"><span>{j.racquet} · {j.stringName} at {j.tension}</span><Pill tone={j.status === 'READY' || j.status === 'COLLECTED' ? 'lime' : ''}>{titleCase(j.status)}</Pill></div>)}
            </section>
          )}
          <section className="card pad stack">
            <h2>Updates</h2>
            {o.events.slice().reverse().map((e) => <div key={e.id} className="kv small"><span>{e.message}</span><span className="muted">{when(e.createdAt)}</span></div>)}
          </section>
        </div>
        <div className="stack">
          <section className="card pad stack">
            <h2>Items</h2>
            {o.lines.map((l) => <div key={l.id} className="kv"><span>{l.qty} × {l.name}</span><span>{money(l.qty * l.unitCents)}</span></div>)}
            {o.discountCents > 0 && <div className="kv" style={{ color: 'var(--lime-ink)' }}><span>Discount{o.discountLabel ? ` (${o.discountLabel})` : ''}</span><span>−{money(o.discountCents)}</span></div>}
            {o.shipCents > 0 && <div className="kv"><span>Shipping</span><span>{money(o.shipCents)}</span></div>}
            <div className="kv"><span>Tax</span><span>{money(o.taxCents)}</span></div>
            {o.storeCreditCents > 0 && <div className="kv" style={{ color: 'var(--lime-ink)' }}><span>Store credit applied</span><span>−{money(o.storeCreditCents)}</span></div>}
            <div className="kv"><strong>Total</strong><strong>{money(o.totalCents)}</strong></div>
            <span className="small muted">{titleCase(o.paymentMethod)} · {titleCase(o.paymentStatus)}{o.refundedCents ? ` · ${money(o.refundedCents)} refunded` : ''}</span>
          </section>
          {o.returns.length > 0 && (
            <section className="card pad stack">
              <h2>Returns</h2>
              {o.returns.map((r) => <div key={r.id} className="kv"><span><span className="mono">{r.number}</span> · {r.reason}</span><span className="row" style={{ gap: 8 }}>{r.status === 'REQUESTED' && <button className="btn small no-print" onClick={() => printReturnSlip(o, r)}>Print slip</button>}<StatusPill status={r.status} /></span></div>)}
            </section>
          )}
          {o.returnable.length > 0 && !returning && <button className="btn" onClick={() => setReturning(true)}>Return or exchange items</button>}
          {returning && (
            <section className="card pad stack">
              <h2>Start a return</h2>
              <span className="small muted">Bring or send the item back within {o.club.returnWindowDays} days. The club inspects it before refunding.</span>
              {o.returnable.map((l) => (
                <label key={l.orderLineId} className="check">
                  <input type="checkbox" checked={!!sel[l.orderLineId]} onChange={(e) => setSel({ ...sel, [l.orderLineId]: e.target.checked ? 1 : 0 })} />
                  <span style={{ flex: 1 }}>{l.name}</span>
                  {sel[l.orderLineId] > 0 && l.maxQty > 1 && (
                    <select className="input" style={{ width: 70 }} aria-label="Quantity" value={sel[l.orderLineId]} onChange={(e) => setSel({ ...sel, [l.orderLineId]: Number(e.target.value) })}>
                      {Array.from({ length: l.maxQty }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                    </select>
                  )}
                </label>
              ))}
              <div className="chips">{REASONS.map((r) => <button key={r} className={'chip ' + (reason === r ? 'on' : '')} onClick={() => setReason(r)}>{r}</button>)}</div>
              <Field label="Details for the club"><textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
              <div className="chips">{[['REFUND', 'Refund'], ['STORE_CREDIT', 'Store credit'], ['EXCHANGE', 'Exchange']].map(([k, l]) => <button key={k} className={'chip ' + (preferred === k ? 'on' : '')} onClick={() => setPreferred(k)}>{l}</button>)}</div>
              <ErrorBox error={act.error} />
              <div className="row"><button className="btn primary" disabled={act.busy || !Object.values(sel).some((q) => q > 0)} onClick={submitReturn}>Send return request</button><button className="btn" onClick={() => setReturning(false)}>Cancel</button></div>
            </section>
          )}
        </div>
      </div>
      <CancelOrderModal order={o} open={cancelOpen} onClose={() => setCancelOpen(false)} onCancelled={(fresh) => { setCancelOpen(false); setNotice(`${fresh.number} was cancelled.${fresh.paymentStatus === 'REFUNDED' ? ' Your refund is on its way.' : ''}`); reload(); }} />
      {toast}
    </>
  );
}
