import { useState } from 'react';
import { downloadCsv } from '../../api.js';
import { useApi, Loading, ErrorBox, Pill, Empty, useAction } from '../../components/ui.jsx';
import { when, titleCase } from '../../format.js';

export default function Audit() {
  const [f, setF] = useState({ kind: '', q: '', action: '', from: '', to: '' });
  const qs = new URLSearchParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v))).toString();
  const { data, error } = useApi('/admin/audit?' + qs);
  const exp = useAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <>
      <div className="page-head"><div><div className="sub">Every change by club staff and Armerd admins, with the reason given</div><h1>Audit log</h1></div>
        <button className="btn" disabled={exp.busy} onClick={() => exp.run(() => downloadCsv('/admin/audit?format=csv&' + qs, 'armerd-audit-log.csv'))}>Export CSV</button></div>
      <div className="chips">{[['', 'Everyone'], ['ADMIN', 'Armerd admins'], ['STAFF', 'Club staff']].map(([k, l]) => <button key={k || 'all'} className={'chip ' + (f.kind === k ? 'on' : '')} onClick={() => setF({ ...f, kind: k })}>{l}</button>)}</div>
      <div className="filters-row">
        <input className="input" style={{ width: 240 }} type="search" aria-label="Search the log" placeholder="Person, target or reason" value={f.q} onChange={set('q')} />
        <input className="input" style={{ width: 200 }} type="search" aria-label="Action" placeholder="Action, e.g. payout, club" value={f.action} onChange={set('action')} />
        <label className="small muted">From <input type="date" value={f.from} onChange={set('from')} /></label>
        <label className="small muted">To <input type="date" value={f.to} onChange={set('to')} /></label>
        {Object.values(f).some(Boolean) && <button className="linkbtn" onClick={() => setF({ kind: '', q: '', action: '', from: '', to: '' })}>Clear</button>}
      </div>
      <ErrorBox error={error || exp.error} />
      {!data ? <Loading /> : data.length === 0 ? <Empty>Nothing matches.</Empty> : (
        <div className="card table-wrap">
          <table className="t">
            <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Reason</th></tr></thead>
            <tbody>{data.map((a) => (
              <tr key={a.id}>
                <td className="muted small">{when(a.createdAt)}</td>
                <td>{a.actor?.name || 'System'} {a.actorKind === 'ADMIN' && <Pill tone="dark">Admin</Pill>}</td>
                <td>{titleCase(a.action.replace(/[._]/g, ' '))}</td>
                <td className="mono small">{a.target}</td>
                <td className="small">{a.reason}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
