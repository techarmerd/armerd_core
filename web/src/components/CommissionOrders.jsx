import { useState } from 'react';
import { Link } from 'react-router-dom';
import { downloadCsv } from '../api.js';
import { useApi, Loading, ErrorBox, Empty, Pill, Kpi, useAction } from './ui.jsx';
import { money, when, titleCase } from '../format.js';

const GROUPS = [['', 'All'], ['executed', 'Completed'], ['open', 'In progress'], ['cancelled', 'Cancelled'], ['failed', 'Delivery failed']];
const orderNo = (seq) => 'A-' + String(seq).padStart(5, '0');
const TONE = { COMPLETED: 'lime', CANCELLED: 'warn' };

// A club's online orders, each with the commission Armerd made on it. Used by Armerd admin (any club) and by the
// club's own Payouts page. `path` is the API route; `from`/`to` (dates) narrow it, e.g. to one payout week.
export default function CommissionOrders({ path, currency, from, to, csvPath, orderLink, title = 'Orders and commission' }) {
  const [group, setGroup] = useState('');
  const [fulfilment, setFulfilment] = useState('');
  const qs = new URLSearchParams({ ...(group && { group }), ...(fulfilment && { fulfilment }), ...(from && { from }), ...(to && { to }) }).toString();
  const { data, error } = useApi(path + (qs ? '?' + qs : ''));
  const exp = useAction();
  const m = (c) => money(c, currency);
  return (
    <section className="card pad stack">
      <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}>
        <h2>{title}</h2>
        <div className="row" style={{ gap: 8 }}>
          <select aria-label="Pickup or delivery" value={fulfilment} onChange={(e) => setFulfilment(e.target.value)}><option value="">Pickup and delivery</option><option value="PICKUP">Pickup only</option><option value="SHIP">Delivery only</option></select>
          {csvPath && <button className="btn small" disabled={exp.busy} onClick={() => exp.run(() => downloadCsv(csvPath + (csvPath.includes('?') ? '&' : '?') + qs, 'orders-commission.csv'))}>Export CSV</button>}
        </div>
      </div>
      <div className="chips">{GROUPS.map(([k, l]) => <button key={k || 'all'} className={'chip ' + (group === k ? 'on' : '')} onClick={() => setGroup(k)}>{l}</button>)}</div>
      <ErrorBox error={error || exp.error} />
      {!data ? <Loading /> : (
        <>
          <div className="grid g4">
            <Kpi label="Orders" value={data.summary.orders} />
            <Kpi label="Goods sold" value={m(data.summary.goodsCents)} note="Excluding delivery fees" />
            <Kpi label="Commission" value={m(data.summary.commissionCents)} note="Armerd’s cut of the goods" />
            <Kpi label="Net to club" value={m(data.summary.netCents)} note="Card orders paid through Armerd, after refunds" />
          </div>
          {data.rows.length === 0 ? <Empty>No orders match.</Empty> : (
            <div className="table-wrap"><table className="t">
              <thead><tr><th>Order</th><th>Customer</th><th>Type</th><th>Status</th><th className="num">Goods</th><th className="num">Commission</th><th className="num">Net to club</th></tr></thead>
              <tbody>{data.rows.map((o) => (
                <tr key={o.id}>
                  <td className="mono">{orderLink ? <Link to={orderLink(o)}>{orderNo(o.seq)}</Link> : orderNo(o.seq)}<div className="small muted">{when(o.createdAt)}</div></td>
                  <td>{o.customerName}</td>
                  <td>{o.fulfilment === 'SHIP' ? 'Delivery' : 'Pickup'}</td>
                  <td><Pill tone={o.failedDelivery ? 'warn' : TONE[o.status]}>{o.failedDelivery ? 'Delivery failed' : titleCase(o.status)}</Pill></td>
                  <td className="num">{m(o.goodsCents)}{o.refundedCents > 0 && <div className="small muted">−{m(o.refundedCents)} refunded</div>}</td>
                  <td className="num">{o.feeCents > 0 ? <><strong>{m(o.feeCents)}</strong><div className="small muted">{(o.feeBps / 100).toFixed(2)}%</div></> : <span className="muted">—</span>}</td>
                  <td className="num">{o.netCents == null ? <span className="muted small">{o.status === 'CANCELLED' ? '—' : 'Settled by club'}</span> : m(o.netCents)}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          {data.summary.capped && <span className="small muted">Showing the latest {data.rows.length}. Totals above cover all {data.summary.orders}. Export for the full list.</span>}
        </>
      )}
    </section>
  );
}
