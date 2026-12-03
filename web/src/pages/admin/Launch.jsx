import { useState } from 'react';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Empty, Pill, Kpi } from '../../components/ui.jsx';
import { when } from '../../format.js';
import { useAdminAction } from './adminKit.jsx';

// The switch between "onboard clubs first" and "open to players". Clubs use their back office either way.
export default function Launch() {
  const can = useCan();
  const { data: d, error, reload } = useApi('/admin/marketplace');
  const { act, toast, run } = useAdminAction(reload);
  const [target, setTarget] = useState('');
  if (error) return <ErrorBox error={error} />;
  if (!d) return <Loading />;
  const unmet = d.readiness.filter((r) => r.ok === false);
  const toggle = () => {
    if (!d.open && unmet.length && !window.confirm(`Not everything is ready:\n\n${unmet.map((r) => '• ' + r.label).join('\n')}\n\nOpen the marketplace to players anyway?`)) return;
    run(d.open ? 'Close the marketplace' : 'Open the marketplace to players', '/admin/marketplace', { open: !d.open }, { method: 'PUT' });
  };
  const pct = Math.min(100, Math.round((d.liveClubs / d.targetClubs) * 100));
  return (
    <>
      <div className="page-head"><div><div className="sub">Clubs first, players after. Clubs use their back office whether this is open or closed.</div><h1>Marketplace launch</h1></div></div>
      <ErrorBox error={act.error} />
      <section className="card pad stack" style={{ borderColor: d.open ? 'var(--accent-edge)' : undefined, background: d.open ? '#fbfde9' : undefined }}>
        <div className="spread" style={{ flexWrap: 'wrap', gap: 12 }}>
          <div className="stack" style={{ gap: 2 }}>
            <span className="row" style={{ gap: 8 }}><h2>{d.open ? 'Open to players' : 'Closed to players'}</h2><Pill tone={d.open ? 'lime' : 'warn'}>{d.open ? 'Live' : 'Clubs only'}</Pill></span>
            <span className="muted small">{d.open ? 'Players can browse club shops and order for pickup and delivery.' : 'Players see a “coming soon” page and can join the waiting list. Armerd admins can still see the real shop to test it.'}</span>
          </div>
          {can('settings') ? <button className={'btn ' + (d.open ? 'danger' : 'primary')} disabled={act.busy} onClick={toggle}>{d.open ? 'Close the marketplace' : 'Open the marketplace'}</button> : <span className="muted small">Only a Super admin can change this.</span>}
        </div>
      </section>

      <div className="grid g4">
        <Kpi label="Clubs live" value={`${d.liveClubs} / ${d.targetClubs}`} note={`${pct}% of your launch target`} />
        <Kpi label="Waiting list" value={d.waitlist} note="Players who asked to be told" />
        <Kpi label="Payments" value={d.readiness.find((r) => r.key === 'payments').ok ? 'On' : 'Off'} note="Online card payment" />
        <Kpi label="Delivery partners" value={d.readiness.find((r) => r.key === 'riders').detail.split(' ')[0]} note="Approved riders" />
      </div>

      <div className="split">
        <section className="card pad stack">
          <h2>Before you open</h2>
          {d.readiness.map((r) => (
            <div key={r.key} className="kv">
              <span className="stack" style={{ gap: 2 }}><strong>{r.label}</strong><span className="muted small">{r.detail}</span></span>
              <Pill tone={r.ok ? 'lime' : r.ok === false ? 'warn' : ''}>{r.ok ? 'Ready' : r.ok === false ? 'Not yet' : 'Check'}</Pill>
            </div>
          ))}
          {can('settings') && (
            <div className="row" style={{ gap: 8, marginTop: 6 }}>
              <input className="input" style={{ width: 120 }} inputMode="numeric" aria-label="Launch target (clubs)" placeholder={`Target: ${d.targetClubs}`} value={target} onChange={(e) => setTarget(e.target.value.replace(/\D/g, ''))} />
              <button className="btn" disabled={act.busy || !target || Number(target) < 1} onClick={() => run('Change the launch target', '/admin/marketplace', { targetClubs: Number(target) }, { method: 'PUT', done: () => setTarget('') })}>Set target clubs</button>
            </div>
          )}
        </section>
        <section className="card pad stack">
          <h2>Recent waiting-list sign-ups</h2>
          {d.recentSignups.length === 0 && <Empty>No one yet.</Empty>}
          {d.recentSignups.map((s) => <div key={s.id} className="kv small"><span>{s.email}{s.city ? ' · ' + s.city : ''}</span><span className="muted">{when(s.createdAt)}</span></div>)}
        </section>
      </div>
      {toast}
    </>
  );
}
