import { useState } from 'react';
import { dist } from '../../units.js';
import { Link, useSearchParams } from 'react-router-dom';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Empty, Pill, Modal, Kpi } from '../../components/ui.jsx';
import { when, titleCase } from '../../format.js';
import { Tabs, useAdminAction, COUNTRY_FLAG } from './adminKit.jsx';

const TABS = [['overview', 'Overview'], ['trips', 'Trips'], ['deliveries', 'Deliveries'], ['riders', 'Riders']];
const TONE = { READY: 'warn', ASSIGNED: '', PICKED_UP: '', DELIVERED: 'lime', FAILED: 'warn', CANCELLED: '', OPEN: 'warn', ACCEPTED: '', IN_PROGRESS: '', DONE: 'lime', ACTIVE: 'lime', PENDING: 'warn', SUSPENDED: '' };

// Armerd runs delivery. This is where it is watched: what is waiting, who is carrying what, how much batching
// is saving, which deliveries failed, and which riders are approved.
export default function Delivery() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'overview';
  const { data: ov, error, reload } = useApi('/admin/delivery/overview');
  const { act, toast, run } = useAdminAction(reload);
  if (error) return <ErrorBox error={error} />;
  if (!ov) return <Loading />;
  const tabs = [['overview', 'Overview', null], ['trips', 'Trips', ov.openBatches || null], ['deliveries', 'Deliveries', ov.failed || null], ['riders', 'Riders', ov.riders.pending || null]];
  return (
    <>
      <div className="page-head"><div><div className="sub">Riders, trips and batching. Armerd collects the delivery fee and pays riders.</div><h1>Delivery</h1></div></div>
      <Tabs tabs={tabs} value={tab} onChange={(k) => setParams({ tab: k })} />
      <ErrorBox error={act.error} />
      {tab === 'overview' && <Overview ov={ov} run={run} />}
      {tab === 'trips' && <Trips run={run} reload={reload} />}
      {tab === 'deliveries' && <Deliveries run={run} />}
      {tab === 'riders' && <Riders run={run} />}
      {toast}
    </>
  );
}

function Overview({ ov, run }) {
  const can = useCan();
  const b = ov.batching;
  const waiting = (ov.deliveries.READY || 0);
  return (
    <>
      <div className="grid g4">
        <Kpi label="Waiting for a rider" value={waiting + (ov.deliveries.ASSIGNED || 0)} note={`${ov.openBatches} open trip${ov.openBatches === 1 ? '' : 's'}`} />
        <Kpi label="On the road" value={ov.deliveries.PICKED_UP || 0} note={`${ov.deliveredToday} delivered today`} />
        <Kpi label="Riders online" value={ov.riders.online} note={`${ov.riders.active} active · ${ov.riders.pending} awaiting approval`} />
        <Kpi label="Failed deliveries" value={ov.failed} note={ov.failed ? 'Need a decision' : 'None'} />
      </div>
      <section className="card pad stack">
        <div className="spread"><h2>What batching saves</h2><span className="muted small">Last 30 days</span></div>
        <div className="grid g4">
          <Kpi label="Miles saved" value={b.savedMiles} note={`${b.savedPct}% fewer than separate trips`} />
          <Kpi label="Trips" value={b.trips} note={`${b.sharedTrips} carried more than one order`} />
          <Kpi label="Orders per trip" value={b.ordersPerTrip} note="Higher means fewer riders needed" />
          <Kpi label="Route vs separate" value={`${b.routeMiles} / ${b.soloMiles} mi`} note="Planned route vs each order alone" />
        </div>
        <span className="small muted">Orders share a trip only when their clubs and drop-offs are close and the extra stops cost clearly less than a separate trip. Tune the limits under <Link to="/admin/settings">Settings</Link>.</span>
      </section>
      {can('delivery') && (
        <section className="card pad stack">
          <h2>Dispatch</h2>
          <span className="small muted">Orders are grouped automatically when a club packs them. “Re-plan” undoes the trips nobody has taken yet and groups them again from scratch, which can find better combinations after several orders arrive.</span>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {ov.markets.map((m) => <button key={m.code} className="btn" onClick={() => run(`Re-plan ${m.name} delivery`, '/admin/delivery/dispatch', { country: m.code })}>{COUNTRY_FLAG[m.code] || ''} Re-plan {m.name}</button>)}
          </div>
        </section>
      )}
    </>
  );
}

function Trips({ run, reload }) {
  const can = useCan();
  const [status, setStatus] = useState('');
  const { data, error, reload: rl } = useApi('/admin/delivery/batches' + (status ? '?status=' + status : ''));
  const { data: riders } = useApi('/admin/delivery/riders?status=ACTIVE');
  const [assign, setAssign] = useState(null);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const done = async () => { await rl(); await reload(); };
  return (
    <>
      <div className="chips">{[['', 'Live'], ['DONE', 'Finished'], ['CANCELLED', 'Cancelled']].map(([k, l]) => <button key={k} className={'chip ' + (status === k ? 'on' : '')} onClick={() => setStatus(k)}>{l}</button>)}</div>
      {data.length === 0 && <Empty>No trips here.</Empty>}
      {data.map((b) => (
        <section key={b.id} className="card pad stack">
          <div className="spread">
            <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}><Pill tone={TONE[b.status]}>{titleCase(b.status)}</Pill><strong>{b.orders.length} order{b.orders.length === 1 ? '' : 's'}</strong><span className="muted small">{dist(b.routeMiles, b.country)} · ~{b.estMinutes} min{b.savedMiles > 0 ? ` · saves ${dist(b.savedMiles, b.country)}` : ''}</span></span>
            <span className="row" style={{ gap: 8 }}>{b.rider ? <span className="small">{b.rider.name} · {titleCase(b.rider.vehicle)}</span> : <span className="small muted">No rider yet</span>}{can('delivery') && ['OPEN', 'ACCEPTED'].includes(b.status) && <button className="btn small" onClick={() => setAssign(b)}>{b.rider ? 'Reassign' : 'Assign'}</button>}</span>
          </div>
          <ol className="route">{(b.stops || []).map((s) => <li key={s.seq + s.type + s.deliveryId} className={s.type === 'PICKUP' ? 'p' : 'd'}><span>{s.type === 'PICKUP' ? 'Pick up' : 'Drop'}</span> {s.label}</li>)}</ol>
          <div className="small muted">{b.orders.map((o) => o.number + ' (' + titleCase(o.status) + ')').join(' · ')} · created {when(b.createdAt)}</div>
        </section>
      ))}
      <Modal open={!!assign} onClose={() => setAssign(null)} title="Assign a rider">
        <div className="stack">
          <span className="small muted">Only active riders in {assign?.country} who aren’t on another trip can take it.</span>
          {(riders || []).filter((r) => r.country === assign?.country && !r.onTrip).map((r) => (
            <button key={r.id} className="listrow" onClick={async () => { const ok = await run('Assign ' + r.name, `/admin/delivery/batches/${assign.id}/assign`, { riderId: r.id }); if (ok) { setAssign(null); await done(); } }}>
              <span className="stack" style={{ gap: 2 }}><strong>{r.name}</strong><span className="muted small">{titleCase(r.vehicle)} · {r.city || r.country}</span></span>
              <Pill tone={r.online ? 'lime' : ''}>{r.online ? 'Online' : 'Offline'}</Pill>
            </button>
          ))}
          {riders && !riders.some((r) => r.country === assign?.country && !r.onTrip) && <Empty>No free riders in this country.</Empty>}
        </div>
      </Modal>
    </>
  );
}

function Deliveries({ run }) {
  const can = useCan();
  const [status, setStatus] = useState('FAILED');
  const { data, error, reload } = useApi('/admin/delivery/deliveries' + (status ? '?status=' + status : ''));
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const act = (label, d, what) => run(`${label} ${d.number}`, `/admin/delivery/deliveries/${d.id}/${what}`, {}, { done: reload });
  return (
    <>
      <div className="chips">{[['FAILED', 'Failed'], ['READY', 'Waiting'], ['ASSIGNED', 'Assigned'], ['PICKED_UP', 'On the road'], ['DELIVERED', 'Delivered'], ['', 'All']].map(([k, l]) => <button key={k} className={'chip ' + (status === k ? 'on' : '')} onClick={() => setStatus(k)}>{l}</button>)}</div>
      {data.length === 0 && <Empty>{status === 'FAILED' ? 'No failed deliveries.' : 'Nothing here.'}</Empty>}
      {data.length > 0 && (
        <div className="table-wrap"><table className="t">
          <thead><tr><th>Order</th><th>Club → area</th><th>Rider</th><th>Status</th><th /></tr></thead>
          <tbody>{data.map((d) => (
            <tr key={d.id}>
              <td><Link to={`/admin/orders?q=${d.number}`} className="mono">{d.number}</Link><div className="small muted">{d.customer}</div></td>
              <td>{d.club}<div className="small muted">→ {d.area} · {dist(d.soloMiles, d.country)}</div></td>
              <td>{d.rider || <span className="muted">—</span>}</td>
              <td><Pill tone={TONE[d.status]}>{titleCase(d.status)}</Pill>{d.failedReason && <div className="small muted">{titleCase(d.failedReason)}{d.failedNote ? ' · ' + d.failedNote : ''}</div>}</td>
              <td className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                {can('delivery') && d.status === 'FAILED' && <><button className="btn small" onClick={() => act('Retry', d, 'retry')}>Retry</button><button className="btn small" onClick={() => act('Mark delivered', d, 'complete')}>Mark delivered</button></>}
                {can('delivery') && ['FAILED', 'READY', 'ASSIGNED'].includes(d.status) && <button className="btn small danger" onClick={() => act('Cancel delivery', d, 'cancel')}>Cancel</button>}
                {can('delivery') && d.status === 'PICKED_UP' && <button className="btn small" onClick={() => act('Mark delivered', d, 'complete')}>Mark delivered</button>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
      <span className="small muted">“Cancel” stops the delivery; refund the player from the order page. “Mark delivered” is for when the player has the parcel but the code couldn’t be used, and is recorded with your reason.</span>
    </>
  );
}

function Riders({ run }) {
  const can = useCan();
  const [status, setStatus] = useState('');
  const { data, error, reload } = useApi('/admin/delivery/riders' + (status ? '?status=' + status : ''));
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const go = (what, label, r) => run(`${label} ${r.name}`, `/admin/delivery/riders/${r.id}/${what}`, {}, { done: reload });
  return (
    <>
      <div className="chips">{[['', 'All'], ['PENDING', 'Awaiting approval'], ['ACTIVE', 'Active'], ['SUSPENDED', 'Suspended']].map(([k, l]) => <button key={k} className={'chip ' + (status === k ? 'on' : '')} onClick={() => setStatus(k)}>{l}</button>)}</div>
      {data.length === 0 && <Empty>No riders here.</Empty>}
      {data.length > 0 && (
        <div className="table-wrap"><table className="t">
          <thead><tr><th>Rider</th><th>Where</th><th>Vehicle</th><th>Delivered</th><th>Status</th><th /></tr></thead>
          <tbody>{data.map((r) => (
            <tr key={r.id}>
              <td><strong>{r.name}</strong><div className="small muted">{r.email} · {r.phone}</div></td>
              <td>{COUNTRY_FLAG[r.country] || ''} {r.city || r.country}</td>
              <td>{titleCase(r.vehicle)}</td>
              <td className="num">{r.delivered}</td>
              <td><Pill tone={TONE[r.status]}>{titleCase(r.status)}</Pill>{r.status === 'ACTIVE' && <div className="small muted">{r.onTrip ? 'On a trip' : r.online ? 'Online' : 'Offline'}</div>}</td>
              <td className="row" style={{ gap: 6, justifyContent: 'flex-end' }}>
                {can('delivery') && r.status === 'PENDING' && <button className="btn small primary" onClick={() => go('approve', 'Approve', r)}>Approve</button>}
                {can('delivery') && r.status === 'ACTIVE' && <button className="btn small danger" onClick={() => go('suspend', 'Suspend', r)}>Suspend</button>}
                {can('delivery') && r.status === 'SUSPENDED' && <button className="btn small" onClick={() => go('reinstate', 'Reinstate', r)}>Reinstate</button>}
              </td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </>
  );
}
