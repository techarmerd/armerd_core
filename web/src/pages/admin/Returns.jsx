import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi, Loading, ErrorBox, Empty, Pill, Kpi } from '../../components/ui.jsx';
import { money, when, titleCase } from '../../format.js';

const TONE = { REQUESTED: 'warn', RECEIVED: '', APPROVED: 'lime', REFUNDED: 'lime', REJECTED: '', CLOSED: '' };

// Every return across every club. Clubs decide them; Armerd watches for slow clubs and unhappy players.
export default function Returns() {
  const [status, setStatus] = useState('');
  const { data, error } = useApi('/admin/returns' + (status ? '?status=' + status : ''));
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const c = data.counts;
  const open = (c.REQUESTED || 0) + (c.RECEIVED || 0);
  const week = Date.now() - 7 * 86400000;
  const slow = data.returns.filter((r) => ['REQUESTED', 'RECEIVED'].includes(r.status) && new Date(r.createdAt) < week).length;
  return (
    <>
      <div className="page-head"><div><div className="sub">Returns across all clubs. Clubs decide them; step in on the order if one is stuck.</div><h1>Returns</h1></div></div>
      <div className="grid g4">
        <Kpi label="Waiting on clubs" value={open} note={`${c.REQUESTED || 0} requested · ${c.RECEIVED || 0} received`} />
        <Kpi label="Older than 7 days" value={slow} note={slow ? 'Clubs may need a nudge' : 'None'} />
        <Kpi label="Refunded or approved" value={(c.APPROVED || 0) + (c.REFUNDED || 0)} />
        <Kpi label="Rejected" value={c.REJECTED || 0} />
      </div>
      <div className="chips">{[['', 'All'], ['REQUESTED', 'Requested'], ['RECEIVED', 'Received'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected']].map(([k, l]) => <button key={k} className={'chip ' + (status === k ? 'on' : '')} onClick={() => setStatus(k)}>{l}</button>)}</div>
      <section className="card table-wrap">
        {data.returns.length === 0 && <Empty>No returns here.</Empty>}
        {data.returns.length > 0 && (
          <table className="t">
            <thead><tr><th>Return</th><th>Club</th><th>Order</th><th>Reason</th><th className="num">Refund</th><th>Status</th></tr></thead>
            <tbody>{data.returns.map((r) => (
              <tr key={r.id}>
                <td className="mono">{r.number}<div className="small muted">{when(r.createdAt)}</div></td>
                <td><Link to={'/admin/clubs/' + r.club.id}>{r.club.name}</Link></td>
                <td><Link to={'/admin/orders?q=' + r.order.number} className="mono">{r.order.number}</Link><div className="small muted">{r.order.customer} · {r.items} item{r.items === 1 ? '' : 's'}</div></td>
                <td>{r.reason}{r.note && <div className="small muted">{r.note}</div>}</td>
                <td className="num">{r.refundCents ? money(r.refundCents, r.club.currency) : '—'}</td>
                <td><Pill tone={TONE[r.status]}>{titleCase(r.status)}</Pill>{r.resolution && <div className="small muted">{titleCase(r.resolution)}</div>}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </>
  );
}
