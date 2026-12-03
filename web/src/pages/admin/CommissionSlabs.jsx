import { useEffect, useState } from 'react';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox } from '../../components/ui.jsx';
import { useAdminAction } from './adminKit.jsx';

export const NAMES = { PICKUP: 'Self-pickup orders', SHIP: 'Delivery orders' };
export const toRows = (list) => list.map((s) => ({ fromInr: String(s.fromInr ?? Math.round((s.fromUsd || 0) * 83)), pct: (s.bps / 100).toFixed(2) }));
export const fromRows = (rows) => rows.map((s) => ({ fromInr: Number(s.fromInr), bps: Math.round(Number(s.pct) * 100) }));

// One table of slabs: "from ₹X a month, Y%". The first row always starts at ₹0.
export function SlabTable({ name, rows, onChange, disabled }) {
  const set = (i, k, v) => onChange(rows.map((s, j) => (j === i ? { ...s, [k]: v } : s)));
  const add = () => { const last = rows[rows.length - 1]; onChange([...rows, { fromInr: String(Number(last.fromInr) + 400000), pct: last.pct }]); };
  return (
    <div className="stack" style={{ gap: 8 }}>
      {rows.map((s, i) => (
        <div key={i} className="row slab-row" style={{ gap: 6 }}>
          <span className="muted small" style={{ width: 40 }}>{i === 0 ? 'From' : 'Over'}</span>
          <span className="muted">₹</span>
          <input className="input" style={{ width: 108 }} inputMode="numeric" aria-label={`${name} slab ${i + 1} volume`} disabled={disabled || i === 0} value={s.fromInr} onChange={(e) => set(i, 'fromInr', e.target.value.replace(/\D/g, ''))} />
          <span className="muted small">/mo →</span>
          <input className="input" style={{ width: 66 }} inputMode="decimal" aria-label={`${name} slab ${i + 1} rate`} disabled={disabled} value={s.pct} onChange={(e) => set(i, 'pct', e.target.value)} />
          <span className="muted">%</span>
          {!disabled && i > 0 && <button type="button" className="linkbtn small" onClick={() => onChange(rows.filter((_, j) => j !== i))} aria-label="Remove slab">✕</button>}
        </div>
      ))}
      {!disabled && rows.length < 8 && <button type="button" className="linkbtn small" style={{ alignSelf: 'flex-start' }} onClick={add}>+ Add a slab</button>}
    </div>
  );
}

// The platform's default slabs. Individual clubs can have their own (see the club's page).
export default function CommissionSlabs() {
  const can = useCan();
  const { data, error, reload } = useApi('/admin/commission');
  const { act, toast, run } = useAdminAction(reload);
  const [f, setF] = useState(null);
  useEffect(() => { if (data) setF({ PICKUP: toRows(data.slabs.PICKUP), SHIP: toRows(data.slabs.SHIP) }); }, [data]);
  if (error) return <ErrorBox error={error} />;
  if (!data || !f) return <Loading />;
  const edit = can('finance');
  const body = () => ({ slabs: { PICKUP: fromRows(f.PICKUP), SHIP: fromRows(f.SHIP) } });
  const changed = JSON.stringify(body().slabs) !== JSON.stringify(data.slabs);
  return (
    <section className="card pad stack" style={{ maxWidth: 760 }}>
      <div className="stack" style={{ gap: 2 }}>
        <h2>Default commission slabs</h2>
        <span className="small muted">Armerd’s cut of the goods on online orders (delivery fees aren’t commissioned). A club’s slab comes from its online order volume last calendar month, in INR. These apply to every club unless the club has its own commission set on its page.</span>
      </div>
      {!edit && <div className="banner info">Finance or a Super admin changes these.</div>}
      <ErrorBox error={act.error} />
      <div className="grid g2" style={{ gap: 16, alignItems: 'start' }}>
        {Object.keys(NAMES).map((t) => (
          <div key={t} className="stack" style={{ gap: 8 }}><strong>{NAMES[t]}</strong><SlabTable name={NAMES[t]} rows={f[t]} disabled={!edit} onChange={(rows) => setF({ ...f, [t]: rows })} /></div>
        ))}
      </div>
      {edit && <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={act.busy || !changed} onClick={() => run('Change default commission slabs', '/admin/commission', body(), { method: 'PUT' })}>Save slabs</button>}
      <span className="small muted">New rates apply to orders placed from now on. Orders already placed keep the commission they were charged.</span>
      {toast}
    </section>
  );
}
