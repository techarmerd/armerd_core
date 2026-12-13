import { useEffect, useState } from 'react';
import { useClub } from '../../components/Layouts.jsx';
import { useAuth } from '../../auth.jsx';
import { useClubApi } from '../../clubApi.js';
import { useMarketplace } from '../../marketplace.jsx';
import { api } from '../../api.js';
import { useApi, Loading, ErrorBox, Pill, useAction, Modal, Field, useToast } from '../../components/ui.jsx';
import { when } from '../../format.js';

const COLS = [
  ['RECEIVED', 'Received', 'Start stringing'],
  ['IN_PROGRESS', 'On the machine', 'Mark ready · notify'],
  ['READY', 'Ready for pickup', 'Hand over'],
  ['COLLECTED', 'Collected today', null]
];

export default function Stringing() {
  const { club } = useClub();
  const { clubs } = useAuth();
  const { modules: mods = {} } = useMarketplace();
  const locationsOn = !!mods.locations;
  const capi = useClubApi();
  const { data: jobs, error, reload } = useApi(`/clubs/${club.id}/string-jobs`);
  const { data: products } = useApi(`/clubs/${club.id}/products`);
  const reels = (products || []).flatMap((p) => p.variants
    .filter((v) => !v.isService && (v.unit === 'm' || (v.unit === 'each' && p.category?.toLowerCase().includes('string'))))
    .map((v) => ({ ...v, name: p.name })));
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ customerName: '', racquet: '', stringName: '', stringVariantId: '', metres: 10, tension: '', notes: '' });
  const assignedLocId = clubs.find((c) => c.id === club.id)?.venue?.locationId;
  const defLocId = (assignedLocId && club.locations?.some((l) => l.id === assignedLocId) ? assignedLocId : null)
    || club.locations?.find((l) => l.isDefault)?.id
    || club.locations?.[0]?.id
    || '';
  const [locId, setLocId] = useState(defLocId);
  const act = useAction();
  const [toast, showToast] = useToast();

  const advance = (j) => act.run(async () => { await capi.post(`/string-jobs/${j.id}/advance`, locId ? { locationId: locId } : {}); await reload(); });
  const create = () => act.run(async () => {
    const picked = reels.find((r) => r.id === form.stringVariantId);
    const metres = picked ? (picked.unit === 'm' ? Number(form.metres) : 1) : 0;
    await capi.post('/string-jobs', { ...form, stringVariantId: form.stringVariantId || null, metres });
    setOpen(false); showToast('String job added'); await reload();
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  // What this player had strung before, so a re-string is one tap
  const [hist, setHist] = useState([]);
  useEffect(() => {
    const name = form.customerName.trim();
    if (!open || name.length < 2) { setHist([]); return undefined; }
    const t = setTimeout(async () => { try { setHist(await api(`/clubs/${club.id}/string-history?q=${encodeURIComponent(name)}`)); } catch { setHist([]); } }, 300);
    return () => clearTimeout(t);
  }, [form.customerName, open, club.id]);

  return (
    <>
      <div className="page-head">
        <div><div className="sub">Players get a text when their racquet is ready</div><h1>Stringing</h1></div>
        <div className="row">
          {club.role === 'OWNER' && club.locations?.length > 1 && (
            <label className="row small">Deduct string from
              <select className="input" style={{ width: 'auto', minHeight: 36 }} value={locId || defLocId} onChange={(e) => setLocId(e.target.value)}>
                {club.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </label>
          )}
          <button className="btn primary" onClick={() => setOpen(true)}>New string job</button>
        </div>
      </div>
      <ErrorBox error={error || act.error} />
      {!jobs ? <Loading /> : (
        <div className="board">
          {COLS.map(([status, title, next]) => {
            const list = jobs.filter((j) => j.status === status);
            return (
              <section key={status} className="col" aria-label={title}>
                <div className="spread" style={{ padding: '2px 4px' }}><h3>{title}</h3><span className="mono small">{list.length}</span></div>
                {list.map((j) => (
                  <article key={j.id} className="job">
                    <div className="spread"><strong>{j.customerName}</strong>{j.order ? <Pill tone="blue">Online</Pill> : <Pill>Walk-in</Pill>}</div>
                    <span className="muted">{j.racquet}</span>
                    <span className="mono small" style={{ background: 'var(--ground)', padding: '5px 8px', borderRadius: 6 }}>{j.stringName} · {j.tension}</span>
                    <span className="small muted">{status === 'COLLECTED' ? 'Collected ' + when(j.updatedAt) : j.dueAt ? 'Due ' + when(j.dueAt) : ''}</span>
                    {j.notes && <span className="small">{j.notes}</span>}
                    {next && <button className="btn small" disabled={act.busy} onClick={() => advance(j)}>{next}</button>}
                  </article>
                ))}
              </section>
            );
          })}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="New string job">
        <Field label="Player"><input value={form.customerName} onChange={set('customerName')} /></Field>
        {hist.length > 0 && (
          <div className="stack" style={{ gap: 6 }}>
            <span className="small muted">Last time</span>
            <div className="chips">{hist.map((h, i) => <button type="button" key={i} className="chip" onClick={() => setForm({ ...form, racquet: h.racquet, stringName: h.stringName, tension: h.tension, stringVariantId: reels.some((r) => r.id === h.stringVariantId) ? h.stringVariantId : '' })}>{h.racquet} · {h.stringName} at {h.tension}</button>)}</div>
          </div>
        )}
        <Field label="Racquet"><input value={form.racquet} onChange={set('racquet')} placeholder="Babolat Pure Aero 98" /></Field>
        <Field label="String from stock" hint="Leave as player’s own string if they brought it">
          <select value={form.stringVariantId} onChange={(e) => { const r = reels.find((x) => x.id === e.target.value); setForm({ ...form, stringVariantId: e.target.value, stringName: r ? r.name : form.stringName, metres: r?.unit === 'each' ? 1 : (form.metres || 10) }); }}>
            <option value="">Player’s own string</option>
            {reels.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.stock} {r.unit === 'm' ? 'm left' : 'packs'})</option>)}
          </select>
        </Field>
        <div className="grid g3" style={{ gap: 10 }}>
          <Field label="String name"><input value={form.stringName} onChange={set('stringName')} /></Field>
          <Field label="Tension"><input value={form.tension} onChange={set('tension')} placeholder="52 lbs" /></Field>
          <Field label={reels.find((x) => x.id === form.stringVariantId)?.unit === 'each' ? 'Packs used' : 'Metres used'}><input type="number" min="0" value={form.metres} onChange={set('metres')} disabled={!form.stringVariantId || reels.find((x) => x.id === form.stringVariantId)?.unit === 'each'} /></Field>
        </div>
        <Field label="Notes"><input value={form.notes} onChange={set('notes')} /></Field>
        <button className="btn primary" disabled={act.busy} onClick={create}>Add job</button>
      </Modal>
      {toast}
    </>
  );
}
