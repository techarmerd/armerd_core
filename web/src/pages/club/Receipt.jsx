import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useMarketplace } from '../../marketplace.jsx';
import { useApi, Loading, ErrorBox } from '../../components/ui.jsx';
import { money, when, titleCase } from '../../format.js';

// Printable documents for any order the club has: the customer receipt and, for delivery orders, a packing slip that
// goes on the parcel. Opens full-page so the browser prints just the paper. Paper: A4 for an ordinary printer or an
// 80 mm roll for a thermal receipt printer (remembered per device). The data comes from /orders/:id/print, the same
// data a tablet app prints from.
const PAPER_KEY = 'armerd_paper';
const readPaper = () => { try { return localStorage.getItem(PAPER_KEY) === 'A4' ? 'A4' : '80'; } catch { return '80'; } };

export default function Receipt() {
  const { clubId, orderId } = useParams();
  const { modules: mods = {} } = useMarketplace();
  const [params, setParams] = useSearchParams();
  const doc = params.get('doc') === 'slip' ? 'slip' : 'receipt';
  const [paper, setPaper] = useState(readPaper);
  const { data: d, error } = useApi(`/clubs/${clubId}/orders/${orderId}/print`);

  // The page size is set from here because the browser's print dialog reads it from the stylesheet.
  useEffect(() => {
    const el = document.createElement('style');
    el.textContent = paper === 'A4' ? '@page { size: A4; margin: 12mm; }' : '@page { size: 80mm auto; margin: 3mm; }';
    document.head.appendChild(el);
    try { localStorage.setItem(PAPER_KEY, paper); } catch { /* storage blocked */ }
    return () => el.remove();
  }, [paper]);

  if (error) return <div className="main"><ErrorBox error={error} /></div>;
  if (!d) return <Loading what="Preparing the document" />;
  const m = (v) => money(v, d.club.currency);
  const delivery = d.delivery;
  return (
    <div style={{ background: 'var(--ground)', minHeight: '100%', padding: 16 }}>
      <div className="receipt-actions stack" style={{ alignItems: 'center', gap: 10 }}>
        <div className="row" style={{ justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn primary" onClick={() => window.print()}>{doc === 'slip' ? 'Print packing slip' : 'Print receipt'}</button>
          {delivery && <button className="btn" onClick={() => setParams(doc === 'slip' ? {} : { doc: 'slip' })}>{doc === 'slip' ? 'Show receipt' : 'Show packing slip'}</button>}
          {mods.orders ? <Link className="btn" to={`/club/${clubId}/orders`}>Back to orders</Link> : <Link className="btn" to={`/club/${clubId}/pos`}>Back to POS</Link>}
        </div>
        <div className="chips" role="group" aria-label="Paper size">
          <button className={'chip ' + (paper === '80' ? 'on' : '')} onClick={() => setPaper('80')}>80 mm receipt roll</button>
          <button className={'chip ' + (paper === 'A4' ? 'on' : '')} onClick={() => setPaper('A4')}>A4 / ordinary printer</button>
        </div>
      </div>

      {doc === 'slip' && delivery ? <Slip d={d} m={m} paper={paper} /> : <ReceiptDoc d={d} m={m} paper={paper} />}
    </div>
  );
}

function ReceiptDoc({ d, m, paper }) {
  const { club, order: o, totals: t } = d;
  return (
    <div className={'receipt paper-' + paper}>
      <h1>{club.name}</h1>
      <div style={{ textAlign: 'center' }}>{[club.addressLine, club.phone].filter(Boolean).join(' · ')}</div>
      <hr />
      <div className="rl"><span>Receipt</span><span>{o.number}</span></div>
      <div className="rl"><span>Date</span><span>{when(o.createdAt)}</span></div>
      {o.customerName && o.customerName !== 'Walk-in' && <div className="rl"><span>Customer</span><span>{o.customerName}</span></div>}
      <hr />
      {d.lines.map((l) => <div key={l.id} className="rl"><span>{l.qty} × {l.name}</span><span>{m(l.totalCents)}</span></div>)}
      <hr />
      <div className="rl"><span>Subtotal</span><span>{m(t.subtotalCents)}</span></div>
      {t.discountCents > 0 && <div className="rl"><span>Discount{t.discountLabel ? ` (${t.discountLabel})` : ''}</span><span>−{m(t.discountCents)}</span></div>}
      {t.shipCents > 0 && <div className="rl"><span>Delivery</span><span>{m(t.shipCents)}</span></div>}
      <div className="rl"><span>Tax</span><span>{m(t.taxCents)}</span></div>
      {t.storeCreditCents > 0 && <div className="rl"><span>Store credit applied</span><span>−{m(t.storeCreditCents)}</span></div>}
      <div className="rl" style={{ fontWeight: 700, fontSize: 15 }}><span>Total</span><span>{m(t.totalCents)}</span></div>
      <hr />
      {t.payments.map((p) => <div key={p.method} className="rl"><span>{t.paymentStatus === 'PAID' ? 'Paid by ' : 'To pay by '}{titleCase(String(p.method).replace('_', ' '))}</span><span>{m(p.cents)}</span></div>)}
      {t.refundedCents > 0 && <div className="rl"><span>Refunded</span><span>−{m(t.refundedCents)}</span></div>}
      <hr />
      <div style={{ textAlign: 'center' }}>Thank you for shopping at {club.name}</div>
      {club.returnWindowDays > 0 && <div style={{ textAlign: 'center', marginTop: 4 }}>Returns within {club.returnWindowDays} days with this receipt</div>}
    </div>
  );
}

// Goes on the parcel. Who it's for, where, and what's inside to tick off. It carries no codes: the rider shows their own
// PIN on their phone when they collect, and the player keeps their delivery code for the door.
function Slip({ d, m, paper }) {
  const { club, order: o, delivery } = d;
  const a = delivery.address;
  const items = d.lines.filter((l) => !l.isService);
  const services = d.lines.filter((l) => l.isService);
  return (
    <div className={'receipt slip paper-' + paper}>
      <div style={{ textAlign: 'center', fontWeight: 700, letterSpacing: '.12em', fontSize: 12 }}>PACKING SLIP · DELIVERY</div>
      <div className="slip-no">{o.number}</div>
      <div style={{ textAlign: 'center' }}>{when(o.createdAt)}</div>
      <hr />
      <div style={{ fontWeight: 700 }}>Deliver to</div>
      <div className="slip-to">
        <strong>{o.customerName}</strong>
        {o.customerPhone && <div>{o.customerPhone}</div>}
        {a ? <div>{a.line1}<br />{[a.city, a.postcode].filter(Boolean).join(' ')}</div> : <div>No address on this order</div>}
      </div>
      <hr />
      <div style={{ fontWeight: 700 }}>Pack ({items.reduce((s, l) => s + l.qty, 0)} item{items.reduce((s, l) => s + l.qty, 0) === 1 ? '' : 's'}){o.pickFrom ? ` · from ${o.pickFrom}` : ''}</div>
      {items.map((l) => (
        <div key={l.id} className="slip-line"><span className="box" aria-hidden="true" /><span><strong>{l.qty} ×</strong> {l.name}{l.sku && <div className="small muted">{l.sku}</div>}</span></div>
      ))}
      {services.length > 0 && <div className="small" style={{ marginTop: 6 }}>Also on this order: {services.map((l) => `${l.qty} × ${l.name}`).join(', ')}</div>}
      <hr />
      <div className="rl"><span>Order total</span><span>{m(d.totals.totalCents)}</span></div>
      <div className="rl"><span>Payment</span><span>{d.totals.paymentStatus === 'PAID' ? 'Paid online' : titleCase(d.totals.paymentStatus)}</span></div>
      <hr />
      <div className="small">Hand this parcel only to the Armerd rider named in the app, after they show their 4-digit pickup PIN. Enter that PIN on the order to release it.</div>
      <div className="small muted" style={{ marginTop: 6, textAlign: 'center' }}>From {club.name}{club.phone ? ' · ' + club.phone : ''}</div>
    </div>
  );
}
