import { Link } from 'react-router-dom';
import { useApi, Loading, ErrorBox, Kpi, Pill, Empty } from '../../components/ui.jsx';
import { BarChart } from '../../components/Charts.jsx';
import { inrWhole } from '../../format.js';

const TONE = { high: 'warn', normal: 'blue', low: '' };

export default function Overview() {
  const { data, error } = useApi('/admin/overview');
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const c = data.clubsByStatus;
  return (
    <>
      <div className="page-head"><div><div className="sub">Everything across every club · money in INR equivalent</div><h1>Platform overview</h1></div>
        <div className="row"><Link className="btn" to="/admin/analytics">Analytics</Link><Link className="btn" to="/admin/finance">Finance</Link></div></div>
      <div className="grid g4">
        <Kpi label="GMV today" value={inrWhole(data.gmvTodayCents)} note={`${data.ordersToday} orders, all channels`} />
        <Kpi label="Armerd fees this month" value={inrWhole(data.feesMonthCents)} note="Platform fee on online orders" />
        <Kpi label="Clubs live" value={c.LIVE || 0} note={`${c.REVIEW || 0} in review · ${c.ONBOARDING || 0} onboarding · ${c.PAUSED || 0} paused`} />
        <Kpi label="Players" value={data.players} note="Accounts that are not club or Armerd staff" />
      </div>
      <div className="split">
        <section className="card pad stack">
          <div className="spread"><h2>GMV, last 14 days</h2><span className="muted small">{data.days.reduce((s, d) => s + d.orders, 0)} orders</span></div>
          <BarChart data={data.days.map((d) => ({ label: d.date.slice(5), value: d.gmvInrCents }))} format={inrWhole} />
        </section>
        <section className="card">
          <div className="card-head"><h2>Needs attention</h2><span className="muted small">{data.alerts.length} open</span></div>
          {data.alerts.length === 0 && <Empty>All clear.</Empty>}
          {data.alerts.map((a, i) => (
            <Link key={i} to={a.link} className="listrow" style={{ textDecoration: 'none' }}>
              <span className="row"><Pill tone={TONE[a.level]}>{a.level === 'high' ? 'Urgent' : a.level === 'normal' ? 'Today' : 'FYI'}</Pill><span className="stack" style={{ gap: 2 }}><strong style={{ fontWeight: 500 }}>{a.title}</strong><span className="muted small">{a.detail}</span></span></span>
              <span className="small">Open</span>
            </Link>
          ))}
        </section>
      </div>
    </>
  );
}
