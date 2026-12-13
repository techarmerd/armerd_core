import { useState } from 'react';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useApi, Loading, ErrorBox, Empty, StatusPill, Pill, Timeline, orderSteps, useAction, useToast, Modal, Field } from '../../components/ui.jsx';
import { money, when, titleCase } from '../../format.js';
import { useMarketplace } from '../../marketplace.jsx';

const STAGES = [
  ['NEW', 'New'], ['PICKING', 'Picking'], ['READY', 'Ready / packed'], ['SHIPPED', 'Shipped'], ['COMPLETED', 'Completed'], ['CANCELLED', 'Cancelled']
];

const NEXT_LABEL = {
  PICKUP: { NEW: 'Start picking', PICKING: 'Mark ready · notify player', READY: 'Hand over to player' },
  SHIP: { NEW: 'Start picking', PICKING: 'Mark packed · request a rider', READY: 'Hand to rider' }
};

// Refunding an in-store sale at the counter: pick the items, say why, and choose whether they go back on the shelf.
function RefundModal({ order, open, onClose, onDone }) {
  const { club } = useClub();
  const capi = useClubApi();
  const act = useAction();
  const [sel, setSel] = useState({});
  const [reason, setReason] = useState('');
  const [restock, setRestock] = useState(true);
  const done = {};
  for (const e of Array.isArray(order.refundLog) ? order.refundLog : []) for (const l of e.lines || []) done[l.lineId] = (done[l.lineId] || 0) + l.qty;
  const lines = order.lines.map((l) => ({ ...l, left: l.qty - (done[l.id] || 0) })).filter((l) => l.left > 0);
  const chosen = Object.entries(sel).filter(([, q]) => q > 0);
  const go = () => act.run(async () => {
    const r = await capi.post(`/orders/${order.id}/refund`, { lines: chosen.map(([orderLineId, qty]) => ({ orderLineId, qty })), reason, restock });
    setSel({}); setReason('');
    onDone(`Refunded ${money(r.refundCents, club.currency)}${r.cashCents ? ` (${money(r.cashCents, club.currency)} cash from the till)` : r.upiCents ? ` (${money(r.upiCents, club.currency)} via UPI)` : ''}`);
  });
  return (
    <Modal open={open} onClose={onClose} title={'Refund ' + order.number}>
      <div className="stack" style={{ gap: 12, minWidth: 'min(480px, 82vw)' }}>
        <span className="muted small">Money goes back the way it was paid. Discounts and tax on the items are refunded in proportion.</span>
        {lines.map((l) => (
          <label key={l.id} className="check">
            <input type="checkbox" checked={!!sel[l.id]} onChange={(e) => setSel({ ...sel, [l.id]: e.target.checked ? l.left : 0 })} />
            <span style={{ flex: 1 }}>{l.name} <span className="muted small">· {money(l.unitCents, club.currency)} each</span></span>
            {sel[l.id] > 0 && l.left > 1 && <select className="input" style={{ width: 70 }} aria-label="Quantity" value={sel[l.id]} onChange={(e) => setSel({ ...sel, [l.id]: Number(e.target.value) })}>{Array.from({ length: l.left }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>}
          </label>
        ))}
        <Field label="Reason"><input className="input" value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} placeholder="Wrong size, faulty, changed mind…" /></Field>
        <label className="check"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />Put the items back on the shelf</label>
        <ErrorBox error={act.error} />
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn danger" disabled={act.busy || !chosen.length || reason.trim().length < 2} onClick={go}>Refund</button></div>
      </div>
    </Modal>
  );
}

export function OrderDetail({ order, onAdvance, onCancel, onRefunded, busy }) {
  const { club } = useClub();
  const { modules: mods = {} } = useMarketplace();
  const [refunding, setRefunding] = useState(false);
  const canRefund = order.channel === 'POS' && order.status === 'COMPLETED' && order.paymentStatus !== 'REFUNDED';
  const [collect, setCollect] = useState('CARD');
  const [code, setCode] = useState('');
  const [manual, setManual] = useState(false);
  const [pin, setPin] = useState('');
  const [manualReason, setManualReason] = useState('');
  // An online pickup order is only handed over against the player's pickup code (their own order page shows it).
  const needsCode = order.channel === 'ONLINE' && order.fulfilment === 'PICKUP' && order.status === 'READY';
  const codeDigits = code.replace(/\D/g, '');
  // A packed delivery order goes to Armerd's rider only against the PIN shown in the rider's app.
  const needsPin = order.fulfilment === 'SHIP' && order.status === 'READY';
  const pinDigits = pin.replace(/\D/g, '');
  const riderName = order.delivery?.rider?.user?.name;
  const codeOk = needsPin ? (manual ? manualReason.trim().length >= 3 : pinDigits.length === 4 && !!riderName) : (!needsCode || (manual ? manualReason.trim().length >= 3 : codeDigits.length === 6));
  const next = NEXT_LABEL[order.fulfilment]?.[order.status];
  const needsPayment = order.paymentStatus === 'PENDING' && order.status === 'READY';
  return (
    <div className="card pad stack">
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div className="stack" style={{ gap: 2 }}>
          <span className="mono small muted">{order.number} · {order.channel === 'POS' ? 'In store' : 'Online'} · {when(order.createdAt)}</span>
          <h2 style={{ fontSize: 22 }}>{order.customerName}</h2>
          <span className="small muted">{[order.customer?.email, order.customer?.phone, order.membership?.memberNo].filter(Boolean).join(' · ')}</span>
        </div>
        <StatusPill status={order.status} label={order.statusLabel} />
      </div>
      <div>
        {order.lines.map((l) => (
          <div className="kv" key={l.id}>
            <span className="stack" style={{ gap: 2 }}><span>{l.qty} × {l.name}</span><span className="mono small muted">{l.variant.sku}{l.stringJobId ? ' · stringing job attached' : ''}</span></span>
            <span>{money(l.qty * l.unitCents)}</span>
          </div>
        ))}
        {order.discountCents > 0 && <div className="kv" style={{ color: 'var(--lime-ink)' }}><span>Discount{order.discountLabel ? ` (${order.discountLabel})` : ''}</span><span>−{money(order.discountCents)}</span></div>}
        {order.shipCents > 0 && <div className="kv"><span>Shipping</span><span>{money(order.shipCents)}</span></div>}
        <div className="kv"><span>Tax</span><span>{money(order.taxCents)}</span></div>
        {order.storeCreditCents > 0 && <div className="kv" style={{ color: 'var(--lime-ink)' }}><span>Store credit applied</span><span>−{money(order.storeCreditCents)}</span></div>}
        <div className="kv"><strong>Total</strong><strong>{money(order.totalCents)}</strong></div>
      </div>
      <div className="row small">
        <Pill tone={order.paymentStatus === 'PAID' ? 'blue' : 'warn'}>{titleCase(order.paymentStatus)}</Pill>
        <span className="muted">{titleCase(order.paymentMethod)} · {order.fulfilment === 'SHIP' ? 'Ship to ' + [order.shipAddress?.line1, order.shipAddress?.city].filter(Boolean).join(', ') : titleCase(order.fulfilment)}</span>
      </div>
      {(order.discountCents > 0 || order.refundedCents > 0) && (
        <div className="small muted">{order.discountCents > 0 && `Discount ${money(order.discountCents)}${order.discountLabel ? ' (' + order.discountLabel + ')' : ''}`}{order.discountCents > 0 && order.refundedCents > 0 && ' · '}{order.refundedCents > 0 && `Refunded ${money(order.refundedCents)}`}</div>
      )}
      <div className="row" style={{ gap: 8 }}>
        <a className="btn small" href={`/club/${club.id}/receipt/${order.id}`} target="_blank" rel="noreferrer">Receipt</a>
        {order.fulfilment === 'SHIP' && order.status !== 'CANCELLED' && <a className="btn small" href={`/club/${club.id}/receipt/${order.id}?doc=slip`} target="_blank" rel="noreferrer">Packing slip</a>}
        {canRefund && <button className="btn small danger" onClick={() => setRefunding(true)}>Refund…</button>}
      </div>
      {canRefund && <RefundModal order={order} open={refunding} onClose={() => setRefunding(false)} onDone={(m) => { setRefunding(false); onRefunded?.(m); }} />}
      <div className="card pad" style={{ background: '#faf9f5' }}>
        <h3 style={{ marginBottom: 10 }}>Progress</h3>
        <Timeline steps={orderSteps(order)} />
        <h3 style={{ margin: '6px 0 8px' }}>History</h3>
        {order.events.map((e) => <div key={e.id} className="kv small"><span>{e.message}</span><span className="muted">{e.actorName || titleCase(e.actorKind)} · {when(e.createdAt)}</span></div>)}
      </div>
      {order.fulfilment === 'SHIP' && order.status === 'SHIPPED' && <div className="banner info">Out for delivery{order.delivery?.rider?.user?.name ? ' with ' + order.delivery.rider.user.name : ''}. Armerd’s rider completes it with the player’s code. Nothing more to do here.</div>}
      {next && (
        <div className="stack">
          {needsPayment && (
            <div className="row">
              <span className="small">Take payment:</span>
              {['CARD', 'CASH', 'UPI', ...(mods.members && order.membershipId ? ['ACCOUNT'] : [])].map((m) => <button key={m} type="button" className={'chip ' + (collect === m ? 'on' : '')} onClick={() => setCollect(m)}>{m === 'ACCOUNT' ? 'Member account' : titleCase(m)}</button>)}
            </div>
          )}
          {needsPin && (
            <div className="card pad stack" style={{ background: '#faf9f5', gap: 8 }}>
              <strong>{manual ? 'Hand over without the PIN' : riderName ? 'Ask the rider for their pickup PIN' : 'Waiting for an Armerd rider'}</strong>
              {riderName && !manual && <span className="small">Rider: <strong>{riderName}</strong>{order.delivery.rider.vehicle ? ' · ' + titleCase(order.delivery.rider.vehicle) : ''}. Check the name matches before you hand the parcel over.</span>}
              {!riderName && !manual && <span className="small muted">Armerd is finding a rider. Delivery is handled by Armerd, not the club. You’ll see the rider’s name here once someone accepts.</span>}
              {manual ? (
                <input className="input" aria-label="Who collected it and how you checked" placeholder="Who collected it, and how did you check?" value={manualReason} maxLength={200} onChange={(e) => setManualReason(e.target.value)} />
              ) : (
                <input className="input pickup-input" inputMode="numeric" autoComplete="off" aria-label="Rider pickup PIN" placeholder="0000" maxLength={4} disabled={!riderName} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
              )}
              {club.role === 'OWNER'
                ? <button type="button" className="linkbtn small" style={{ alignSelf: 'flex-start' }} onClick={() => setManual((m) => !m)}>{manual ? '← Enter the PIN instead' : 'Rider can’t show a PIN? Verify in person'}</button>
                : !manual && <span className="small muted">No PIN? Ask the club admin.</span>}
            </div>
          )}
          {needsCode && (
            <div className="card pad stack" style={{ background: '#faf9f5', gap: 8 }}>
              <strong>{manual ? 'Verify in person' : 'Ask the player for their pickup code'}</strong>
              {manual ? (
                <>
                  <span className="small muted">Only if they can’t show the code. This is recorded on the order.</span>
                  <input className="input" aria-label="How you checked who is collecting" placeholder="How did you check? e.g. photo ID matched the name" value={manualReason} maxLength={200} onChange={(e) => setManualReason(e.target.value)} />
                </>
              ) : (
                <>
                  <span className="small muted">They’ll find a 6-digit code on their order page in Armerd. It proves the person collecting is the person who ordered.</span>
                  <input className="input pickup-input" inputMode="numeric" autoComplete="off" aria-label="Pickup code" placeholder="000 000" maxLength={7} value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))} />
                </>
              )}
              {club.role === 'OWNER'
                ? <button type="button" className="linkbtn small" style={{ alignSelf: 'flex-start' }} onClick={() => setManual((m) => !m)}>{manual ? '← Enter the code instead' : 'Can’t show the code? Verify in person'}</button>
                : !manual && <span className="small muted">No code? Ask the club admin to verify them in person.</span>}
            </div>
          )}
          <div className="row">
            <button className="btn accent" disabled={busy || !codeOk} onClick={() => onAdvance({ ...(needsPayment && { collectWith: collect }), ...(needsPin && (manual ? { manualReason: manualReason.trim() } : { riderPin: pinDigits })), ...(needsCode && (manual ? { manualReason: manualReason.trim() } : { pickupCode: codeDigits })) })}>{next}</button>
            {['NEW', 'PICKING', 'READY'].includes(order.status) && <button className="btn danger" disabled={busy} onClick={onCancel}>Cancel &amp; refund</button>}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Orders() {
  const { club } = useClub();
  const capi = useClubApi();
  const [stage, setStage] = useState('NEW');
  const [selId, setSelId] = useState(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const { data, error, reload } = useApi(`/clubs/${club.id}/orders?status=${stage}`);
  const act = useAction();
  const [toast, showToast] = useToast();

  const orders = data?.orders || [];
  const sel = orders.find((o) => o.id === selId) || orders[0];

  const advance = (body) => act.run(async () => {
    const o = await capi.post(`/orders/${sel.id}/advance`, body || {});
    showToast(`${o.number} → ${o.statusLabel}`);
    setSelId(null);
    await reload();
  });
  const cancel = () => act.run(async () => {
    await capi.post(`/orders/${sel.id}/cancel`, { reason });
    setCancelOpen(false); setReason('');
    showToast('Order cancelled and refunded');
    await reload();
  });

  return (
    <>
      <div className="page-head">
        <div><div className="sub">Online and app orders · pickup and shipping</div><h1>Orders &amp; fulfilment</h1></div>
      </div>
      <div className="chips">
        {STAGES.map(([k, label]) => (
          <button key={k} className={'chip ' + (stage === k ? 'on' : '')} onClick={() => { setStage(k); setSelId(null); }}>
            {label}{data?.counts?.[k] ? ` · ${data.counts[k]}` : ''}
          </button>
        ))}
      </div>
      <ErrorBox error={error || act.error} />
      {!data ? <Loading /> : (
        <div className="split">
          <div className="card">
            {orders.length === 0 && <Empty>No orders in this stage.</Empty>}
            {orders.map((o) => (
              <button key={o.id} className={'listrow ' + (sel?.id === o.id ? 'on' : '')} onClick={() => setSelId(o.id)}>
                <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                  <strong><span className="mono">{o.number}</span> · {o.customerName}</strong>
                  <span className="muted small">{o.lines.map((l) => l.name).join(', ')}</span>
                </span>
                <span className="stack" style={{ gap: 4, alignItems: 'flex-end' }}>
                  <Pill tone={o.fulfilment === 'SHIP' ? 'blue' : ''}>{o.fulfilment === 'SHIP' ? 'Ship' : o.fulfilment === 'PICKUP' ? 'Pickup' : 'In store'}</Pill>
                  <span className="muted small">{when(o.createdAt)}</span>
                </span>
              </button>
            ))}
          </div>
          {sel ? <OrderDetail order={sel} busy={act.busy} onAdvance={advance} onCancel={() => setCancelOpen(true)} onRefunded={async (m) => { showToast(m); await reload(); }} /> : <div />}
        </div>
      )}
      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title={'Cancel ' + (sel?.number || '')}>
        <p className="muted">Stock goes back on the shelf and the player is refunded in full ({money(sel?.totalCents || 0)}).</p>
        <Field label="Reason (shown to the player)"><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Out of stock after count" /></Field>
        <button className="btn danger" disabled={reason.trim().length < 3 || act.busy} onClick={cancel}>Cancel order</button>
      </Modal>
      {toast}
    </>
  );
}
