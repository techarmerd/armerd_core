import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { downloadPdf, post } from '../../api.js';
import { useApi, Loading, ErrorBox, StatusPill, useAction, Field } from '../../components/ui.jsx';
import { money, when } from '../../format.js';

// No login: the token in the URL is the vendor's key to this one purchase order. Reached from
// the link a club shares when it sends an order (email delivery itself is mocked in this app).
export default function VendorPortal() {
  const { token } = useParams();
  const { data, error, reload } = useApi(`/vendor/${token}`);
  const act = useAction();
  const [note, setNote] = useState('');

  const confirm = () => act.run(async () => { await post(`/vendor/${token}/confirm`); await reload(); });
  const ship = () => act.run(async () => { await post(`/vendor/${token}/ship`, { note: note || undefined }); await reload(); });

  return (
    <div className="auth" style={{ gridTemplateColumns: '1fr', minHeight: '100vh' }}>
      <div className="auth-form" style={{ maxWidth: 560, margin: '0 auto', width: '100%' }}>
        <span className="brand" style={{ padding: 0, color: 'var(--ink)' }}>armerd</span>
        {error ? <ErrorBox error={error} /> : !data ? <Loading /> : (
          <div className="stack" style={{ gap: 16 }}>
            <div className="spread" style={{ alignItems: 'flex-start' }}>
              <div className="stack" style={{ gap: 2 }}>
                <span className="mono small muted">{data.number} · {when(data.createdAt)}</span>
                <h1 style={{ fontSize: 26 }}>{data.club.name}</h1>
                <span className="muted small">{data.club.city}</span>
                {data.vendor && (
                  <span className="muted small">
                    To: <strong>{data.vendor.name}</strong>
                    {data.vendor.contactName ? ` · Contact: ${data.vendor.contactName}` : ''}
                    {data.vendor.gstNo ? ` · GST No.: ${data.vendor.gstNo}` : ''}
                    {data.vendor.address ? ` · ${data.vendor.address}` : ''}
                  </span>
                )}
              </div>
              <div className="stack" style={{ gap: 6, alignItems: 'flex-end' }}>
                <StatusPill status={data.status} />
                <button type="button" className="btn small" disabled={act.busy} onClick={() => act.run(() => downloadPdf(`/vendor/${token}/pdf`, `${data.number}.pdf`))}>
                  Download PO PDF
                </button>
              </div>
            </div>
            {data.note && <div className="banner info">Note from the club: {data.note}</div>}
            <div className="card pad">
              {data.lines.map((l) => (
                <div className="kv" key={l.id}>
                  <span>{l.qtyOrdered} × {l.name}</span>
                  <span>{money(l.qtyOrdered * l.costCents, data.club.currency)}</span>
                </div>
              ))}
              <div className="kv"><strong>Total</strong><strong>{money(data.totalCostCents, data.club.currency)}</strong></div>
            </div>
            <ErrorBox error={act.error} />
            {data.status === 'SENT' && (
              <div className="stack">
                <p className="muted small">Confirming lets the club know you can fill this order.</p>
                <button className="btn accent big" disabled={act.busy} onClick={confirm}>Confirm order</button>
              </div>
            )}
            {data.status === 'CONFIRMED' && (
              <div className="stack">
                <Field label="Tracking or note (optional)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. tracking number" /></Field>
                <button className="btn accent big" disabled={act.busy} onClick={ship}>Mark as shipped</button>
              </div>
            )}
            {data.status === 'SHIPPED' && <p className="muted">Marked as shipped. The club will check the delivery in once it arrives.</p>}
            {data.status === 'RECEIVED' && <p className="muted">The club has received this order in full. Thanks!</p>}
            {data.status === 'CANCELLED' && <p className="muted">This order was cancelled by the club.</p>}
            <div className="stack" style={{ gap: 4 }}>
              <h3>History</h3>
              {data.events.map((e) => <div key={e.id} className="kv small"><span>{e.message}</span><span className="muted">{when(e.createdAt)}</span></div>)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
