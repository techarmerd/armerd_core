import { useState } from 'react';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useApi, Loading, ErrorBox, Empty, StatusPill, Pill, useAction, useToast, Field, LockIcon } from '../../components/ui.jsx';
import { money, when, titleCase } from '../../format.js';

const CONDITIONS = [
  ['RESELLABLE', 'Resellable', 'Back on the shelf'],
  ['OPEN_BOX', 'Open box', 'Back in stock, sell as open box'],
  ['DAMAGED', 'Damaged', 'Written off'],
  ['DEFECTIVE', 'Defective', 'Written off, claim from vendor']
];
const RESOLUTIONS = [['REFUND', 'Refund'], ['STORE_CREDIT', 'Store credit'], ['EXCHANGE', 'Exchange'], ['NONE', 'No refund']];

function ReturnDetail({ ret, onDone }) {
  const capi = useClubApi();
  const [condition, setCondition] = useState('RESELLABLE');
  const [resolution, setResolution] = useState(ret.preferred && ret.preferred !== 'NONE' ? ret.preferred : 'REFUND');
  const [note, setNote] = useState('');
  const act = useAction();
  const goods = ret.lines.reduce((s, l) => s + l.qty * l.orderLine.unitCents, 0);
  const open = ['REQUESTED', 'RECEIVED'].includes(ret.status);

  const pickCondition = (k) => {
    setCondition(k);
    if (k === 'RESELLABLE' && resolution === 'NONE') {
      setResolution(ret.preferred && ret.preferred !== 'NONE' ? ret.preferred : 'REFUND');
    }
  };

  const decide = (approve) => act.run(async () => {
    await capi.post(`/returns/${ret.id}/decide`, approve ? { approve, condition, resolution, note } : { approve, note });
    onDone(approve ? 'Return approved' : 'Return declined');
  });
  const receive = () => act.run(async () => { await capi.post(`/returns/${ret.id}/receive`); onDone('Marked as received'); });

  return (
    <div className="card pad stack">
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div className="stack" style={{ gap: 2 }}>
          <span className="mono small muted">{ret.number} · order {ret.orderNumber} · {when(ret.createdAt)}</span>
          <h2 style={{ fontSize: 21 }}>{ret.order.customer?.name || ret.order.customerName}</h2>
          <span className="small muted">Paid by {titleCase(ret.order.paymentMethod)} · wants {titleCase(ret.preferred)}</span>
        </div>
        <StatusPill status={ret.status} />
      </div>
      {ret.lines.map((l) => <div key={l.id} className="kv"><span>{l.qty} × {l.orderLine.name}</span><span>{money(l.qty * l.orderLine.unitCents)}</span></div>)}
      <div className="card pad" style={{ background: '#faf9f5' }}><strong>{ret.reason}</strong>{ret.note && <p className="muted" style={{ margin: '4px 0 0' }}>{ret.note}</p>}</div>
      {open ? (
        <>
          {ret.status === 'REQUESTED' && <button className="btn" disabled={act.busy} onClick={receive}>Item received at the pro shop</button>}
          <div className="stack" style={{ gap: 8 }}><h3>Condition on inspection</h3>
            <div className="grid g2" style={{ gap: 8 }}>{CONDITIONS.map(([k, l, sub]) => <button key={k} className={'choice ' + (condition === k ? 'on' : '')} onClick={() => pickCondition(k)}><strong>{l}</strong><span className="sub">{sub}</span></button>)}</div>
          </div>
          <div className="stack" style={{ gap: 8 }}><h3>Resolution</h3>
            <div className="chips">{RESOLUTIONS.map(([k, l]) => {
              const locked = condition === 'RESELLABLE' && k === 'NONE';
              return (
                <button
                  key={k}
                  type="button"
                  className={'chip ' + (resolution === k ? 'on' : '') + (locked ? ' chip-locked' : '')}
                  disabled={locked}
                  title={locked ? 'Locked for resellable items' : undefined}
                  onClick={() => !locked && setResolution(k)}
                >
                  {locked && <LockIcon size={13} />}
                  {l}
                </button>
              );
            })}</div>
          </div>
          <div className="card pad" style={{ background: 'var(--ink)', color: '#fff', fontSize: 14 }}>
            <span className="small" style={{ color: '#c9ccd3' }}>When you approve</span>
            <div>Stock: {condition === 'RESELLABLE' || condition === 'OPEN_BOX' ? `+${ret.lines.reduce((s, l) => s + l.qty, 0)} back to the pro shop` : 'returned then written off, logged as damaged'}</div>
            <div>Money: {(() => {
              const ord = ret.order;
              const discRatio = ord.subtotalCents ? (ord.subtotalCents - ord.discountCents) / ord.subtotalCents : 1;
              const est = Math.min(Math.max(0, ord.totalCents - ord.refundedCents), Math.round(goods * discRatio));
              return resolution === 'REFUND' ? `refund about ${money(est)} (+ tax share) to ${titleCase(ord.paymentMethod)}` : resolution === 'STORE_CREDIT' ? `about ${money(est)} (+ tax share) as store credit` : resolution === 'EXCHANGE' ? 'nothing moves; ring up the swap on the POS' : 'nothing moves';
            })()}</div>
          </div>
          <Field label="Note to the player (optional)"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <ErrorBox error={act.error} />
          <div className="row"><button className="btn primary" disabled={act.busy} onClick={() => decide(true)}>Approve &amp; notify player</button><button className="btn danger" disabled={act.busy || note.length < 3} onClick={() => decide(false)} title="Add a note to decline">Decline</button></div>
        </>
      ) : (
        <div className="kv"><span>{titleCase(ret.condition || '')} · {titleCase(ret.resolution || 'declined')}</span><span>{ret.refundCents ? money(ret.refundCents) : ''}</span></div>
      )}
    </div>
  );
}

export default function Returns() {
  const { club } = useClub();
  const [tab, setTab] = useState('returns');
  const [selId, setSelId] = useState(null);
  const returns = useApi(`/clubs/${club.id}/returns`);
  const damages = useApi(tab === 'damages' ? `/clubs/${club.id}/damages` : null);
  const [toast, showToast] = useToast();
  const list = returns.data || [];
  const sel = list.find((r) => r.id === selId) || list.find((r) => ['REQUESTED', 'RECEIVED'].includes(r.status)) || list[0];

  return (
    <>
      <div className="page-head">
        <div><div className="sub">Return window {club.returnWindowDays} days · strung racquets are final sale</div><h1>Returns &amp; damages</h1></div>
      </div>
      <div className="tabs"><button className={tab === 'returns' ? 'on' : ''} onClick={() => setTab('returns')}>Returns</button><button className={tab === 'damages' ? 'on' : ''} onClick={() => setTab('damages')}>Damaged stock</button></div>
      {tab === 'returns' && (returns.error ? <ErrorBox error={returns.error} /> : !returns.data ? <Loading /> : (
        <div className="split">
          <div className="card">
            {list.length === 0 && <Empty>No returns yet.</Empty>}
            {list.map((r) => (
              <button key={r.id} className={'listrow ' + (sel?.id === r.id ? 'on' : '')} onClick={() => setSelId(r.id)}>
                <span className="stack" style={{ gap: 2 }}><strong><span className="mono">{r.number}</span> · {r.order.customer?.name || r.order.customerName}</strong><span className="muted small">{r.lines.map((l) => l.orderLine.name).join(', ')} · {r.reason}</span></span>
                <StatusPill status={r.status} />
              </button>
            ))}
          </div>
          {sel && <ReturnDetail key={sel.id} ret={sel} onDone={(m) => { showToast(m); returns.reload(); }} />}
        </div>
      ))}
      {tab === 'damages' && (!damages.data ? <Loading /> : (
        <div className="card table-wrap">
          {damages.data.length === 0 && <Empty>No damaged stock logged. Use “Damaged” on a product’s variant to log one.</Empty>}
          {damages.data.length > 0 && (
            <table className="t">
              <thead><tr><th>Logged</th><th>Item</th><th className="num">Qty</th><th>Cause</th><th className="num">Cost value</th><th>Outcome</th></tr></thead>
              <tbody>{damages.data.map((d) => <tr key={d.id}><td className="muted">{when(d.createdAt)}</td><td>{d.variant.product.name} <span className="mono small muted">{d.variant.sku}</span></td><td className="num">{d.qty}</td><td>{d.cause}</td><td className="num">{money(d.costCents)}</td><td><Pill tone={d.outcome === 'WRITE_OFF' ? '' : 'blue'}>{titleCase(d.outcome)}</Pill></td></tr>)}</tbody>
            </table>
          )}
        </div>
      ))}
      {toast}
    </>
  );
}
