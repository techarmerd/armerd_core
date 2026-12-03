import { useState } from 'react';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Empty, Pill, Kpi } from '../../components/ui.jsx';
import { money, inrWhole, when } from '../../format.js';
import { useAdminAction, COUNTRY_FLAG } from './adminKit.jsx';

const thisMonth = () => new Date().toISOString().slice(0, 7);

// Delivery money: fees collected from players, pay owed to riders, the margin between them, and rider payouts.
export default function DeliveryFinance() {
  const can = useCan();
  const [period, setPeriod] = useState(thisMonth());
  const eco = useApi('/admin/finance/delivery?period=' + period);
  const acc = useApi('/admin/finance/rider-accruals');
  const pay = useApi('/admin/finance/rider-payouts');
  const reloadAll = () => { acc.reload(); pay.reload(); };
  const { act, toast, run } = useAdminAction(reloadAll);
  const err = eco.error || acc.error || pay.error;
  if (err) return <ErrorBox error={err} />;
  if (!eco.data || !acc.data || !pay.data) return <Loading />;
  const t = eco.data.totals;
  const owed = acc.data.length;
  return (
    <>
      <div className="filters-row"><label className="small muted">Month <input type="month" value={period} max={thisMonth()} onChange={(e) => setPeriod(e.target.value)} /></label></div>
      <div className="grid g4">
        <Kpi label="Delivery fees collected" value={inrWhole(t.feeInrCents)} note={`${t.orders} delivery orders · INR equivalent`} />
        <Kpi label="Rider pay" value={inrWhole(t.riderPayInrCents)} note={`${t.deliveries} deliveries completed`} />
        <Kpi label="Delivery margin" value={inrWhole(t.marginInrCents)} note={t.marginInrCents < 0 ? 'Delivery is costing more than it earns' : 'Fees minus rider pay'} />
        <Kpi label="Saved by batching" value={inrWhole(t.savedPayInrCents)} note="Rider pay avoided vs separate trips" />
      </div>
      <section className="card table-wrap">
        {eco.data.rows.length === 0 && <Empty>No delivery activity in {eco.data.period}.</Empty>}
        {eco.data.rows.length > 0 && (
          <table className="t">
            <thead><tr><th>Market</th><th className="num">Orders</th><th className="num">Fees</th><th className="num">Trips</th><th className="num">Rider pay</th><th className="num">Margin</th><th className="num">Saved</th></tr></thead>
            <tbody>{eco.data.rows.map((r) => (
              <tr key={r.country}>
                <td>{COUNTRY_FLAG[r.country] || ''} {r.name}</td>
                <td className="num">{r.orders}</td><td className="num">{money(r.feeCents, r.currency)}</td>
                <td className="num">{r.trips}</td><td className="num">{money(r.riderPayCents, r.currency)}</td>
                <td className="num"><strong style={r.marginCents < 0 ? { color: '#b3261e' } : undefined}>{money(r.marginCents, r.currency)}</strong></td>
                <td className="num">{money(r.savedPayCents, r.currency)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
      <section className="card pad stack">
        <div className="spread"><h2>Rider payouts</h2>{can('finance') && <button className="btn primary" disabled={act.busy || !owed} onClick={() => run('Generate rider payouts', '/admin/finance/rider-payouts/generate', {})}>Generate payouts ({owed})</button>}</div>
        <ErrorBox error={act.error} />
        {owed > 0 && (
          <div className="stack" style={{ gap: 0 }}>
            <span className="small muted">Finished trips not yet in a payout</span>
            {acc.data.map((x) => <div key={x.riderId} className="kv"><span>{x.name} <span className="muted small">· {x.trips} trip{x.trips === 1 ? '' : 's'} · {x.deliveries} deliveries</span></span><strong>{money(x.amountCents, x.currency)}</strong></div>)}
          </div>
        )}
        {pay.data.length === 0 && owed === 0 && <Empty>Nothing owed to riders yet.</Empty>}
        {pay.data.length > 0 && (
          <div className="table-wrap"><table className="t">
            <thead><tr><th>Rider</th><th>Trips up to</th><th className="num">Deliveries</th><th className="num">Amount</th><th>Status</th><th /></tr></thead>
            <tbody>{pay.data.map((p) => (
              <tr key={p.id}>
                <td><strong>{p.rider}</strong><div className="small muted">{p.email}</div></td>
                <td>{when(p.periodEnd)}</td><td className="num">{p.deliveries}</td><td className="num"><strong>{money(p.amountCents, p.currency)}</strong></td>
                <td><Pill tone={p.status === 'PAID' ? 'lime' : 'warn'}>{p.status === 'PAID' ? 'Paid' : 'To pay'}</Pill>{p.paidAt && <div className="small muted">{when(p.paidAt)}</div>}</td>
                <td>{can('finance') && p.status === 'PENDING' && <button className="btn small" onClick={() => run(`Mark ${p.rider}'s payout paid`, `/admin/finance/rider-payouts/${p.id}/pay`, {})}>Mark paid</button>}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <span className="small muted">Mark a payout paid after you’ve sent the money (bank transfer or payout provider). Armerd doesn’t move rider money automatically yet.</span>
      </section>
      {toast}
    </>
  );
}
