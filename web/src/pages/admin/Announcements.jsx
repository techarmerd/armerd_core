import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Empty, Field, useAction, useToast } from '../../components/ui.jsx';
import { when } from '../../format.js';
import { COUNTRIES } from '../../location.jsx';

const AUDIENCES = [['players', 'Players'], ['clubs', 'Club teams'], ['riders', 'Delivery partners'], ['all', 'Everyone']];

// A message that lands in people's in-app notifications. Use it for downtime, new features, policy changes.
export default function Announcements() {
  const can = useCan();
  const { data: past, error, reload } = useApi('/admin/announcements');
  const [f, setF] = useState({ audience: 'players', country: '', title: '', body: '' });
  const [count, setCount] = useState(null);
  const act = useAction();
  const [toast, show] = useToast();
  const body = { audience: f.audience, ...(f.country && f.audience !== 'players' && { country: f.country }), title: f.title.trim(), body: f.body.trim() || undefined };
  useEffect(() => {
    let live = true;
    api('/admin/announcements', { method: 'POST', body: { ...body, preview: true, title: f.title.trim().length >= 3 ? f.title.trim() : 'preview' } }).then((r) => live && setCount(r.recipients)).catch(() => live && setCount(null));
    return () => { live = false; };
  }, [f.audience, f.country]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = () => {
    if (!window.confirm(`Send this to ${count ?? 'the selected'} people? It can’t be recalled.`)) return;
    act.run(async () => { const r = await api('/admin/announcements', { method: 'POST', body }); show(`Sent to ${r.recipients} people`); setF({ ...f, title: '', body: '' }); await reload(); });
  };
  if (error) return <ErrorBox error={error} />;
  return (
    <>
      <div className="page-head"><div><div className="sub">Message players, clubs or riders in the app’s notification bell</div><h1>Announcements</h1></div></div>
      <div className="split">
        <section className="card pad stack">
          {!can('users') && <div className="banner info">Your role can read announcements but not send them.</div>}
          <div className="grid g2" style={{ gap: 12 }}>
            <Field label="Who gets it"><select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })}>{AUDIENCES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Country" hint={f.audience === 'players' ? 'Players can’t be filtered by country' : undefined}><select disabled={f.audience === 'players'} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })}><option value="">All countries</option>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Field>
          </div>
          <Field label="Title"><input maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Scheduled maintenance on Sunday" /></Field>
          <Field label="Message (optional)"><textarea rows={4} maxLength={600} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>
          <ErrorBox error={act.error} />
          <div className="row"><button className="btn primary" disabled={!can('users') || act.busy || f.title.trim().length < 3 || !count} onClick={send}>Send{count != null ? ` to ${count}` : ''}</button><span className="small muted">In-app only. Email and SMS aren’t connected yet.</span></div>
        </section>
        <section className="card pad stack">
          <h2>Sent so far</h2>
          {!past ? <Loading /> : past.length === 0 ? <Empty>Nothing sent yet.</Empty> : past.map((a) => (
            <div key={a.id} className="stack" style={{ gap: 2, borderBottom: '1px solid var(--line)', paddingBottom: 8 }}>
              <strong>{a.title}</strong>{a.body && <span className="small">{a.body}</span>}
              <span className="small muted">{a.audience}{a.country ? ' · ' + a.country : ''} · {a.recipients} people · {a.by} · {when(a.createdAt)}</span>
            </div>
          ))}
        </section>
      </div>
      {toast}
    </>
  );
}
