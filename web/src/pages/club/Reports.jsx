import { useState } from 'react';
import { downloadCsv } from '../../api.js';
import { useClub } from '../../components/Layouts.jsx';
import { useApi, Loading, ErrorBox, Kpi, useAction } from '../../components/ui.jsx';
import { BarChart, HBars } from '../../components/Charts.jsx';
import { money } from '../../format.js';

// Sales for the club: by day, channel, payment, category and product. Margin is for the club admin only.
export default function Reports() {
  const { club } = useClub();
  const [days, setDays] = useState(30);
  const { data: d, error } = useApi(`/clubs/${club.id}/reports?days=${days}`);
  const exp = useAction();
  const m = (v) => money(v, club.currency);
  return (
    <>
      <div className="page-head"><div><div className="sub">What sold, how it was paid and what it earned. Net of refunds; cancelled orders left out.</div><h1>Reports</h1></div>
        <div className="row">
          <div className="chips">{[7, 30, 90].map((n) => <button key={n} className={'chip ' + (days === n ? 'on' : '')} onClick={() => setDays(n)}>Last {n} days</button>)}</div>
          <button className="btn" disabled={exp.busy} onClick={() => exp.run(() => downloadCsv(`/clubs/${club.id}/reports?days=${days}&format=csv`, `sales-${days}d.csv`))}>Export CSV</button>
        </div></div>
      <ErrorBox error={error || exp.error} />
      {!d ? <Loading /> : (
        <>
          <div className="grid g4">
            <Kpi label="Net sales" value={m(d.netCents)} note={`${d.orders} orders · avg ${m(d.avgOrderCents)}`} />
            <Kpi label="Discounts given" value={m(d.discountsCents)} note="Promotions and till discounts" />
            <Kpi label="Refunded" value={m(d.refundsCents)} note={`Tax collected ${m(d.taxCents)}`} />
            <Kpi label="Margin" value={d.marginCents == null ? '—' : m(d.marginCents)} note={d.marginCents == null ? 'Club admin only' : 'Sales less what the stock cost'} />
          </div>
          <section className="card pad stack">
            <div className="spread"><h2>Sales per day</h2><span className="muted small">{d.days} days</span></div>
            <BarChart data={d.byDay.map((x) => ({ label: x.date.slice(5), value: x.cents }))} format={m} height={170} />
          </section>
          <div className="grid g2">
            <section className="card pad stack"><h2>In store vs online</h2><HBars rows={d.byChannel.map((x) => ({ label: x.key, value: x.cents, note: x.orders + ' orders' }))} format={m} /></section>
            <section className="card pad stack"><h2>How people paid</h2><HBars color="var(--ink)" rows={d.byPayment.map((x) => ({ label: x.key, value: x.cents, note: x.orders + ' orders' }))} format={m} /></section>
            <section className="card pad stack"><h2>By category</h2><HBars rows={d.byCategory.map((x) => ({ label: x.key, value: x.cents, note: x.units + ' units' }))} format={m} /></section>
            <section className="card pad stack"><h2>Top products</h2><HBars color="var(--ink)" rows={d.topProducts.map((x) => ({ label: x.key, value: x.cents, note: x.units + ' sold' }))} format={m} empty="No product sales yet." /></section>
          </div>
        </>
      )}
    </>
  );
}
