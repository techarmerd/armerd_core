import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCan } from '../../auth.jsx';
import { ErrorBox } from '../../components/ui.jsx';
import { SlabTable, NAMES, toRows, fromRows } from './CommissionSlabs.jsx';
import { useAdminAction } from './adminKit.jsx';

// A club's own commission. For pickup and for delivery separately: follow the platform slabs, or use slabs
// agreed with this club (a single row is a flat rate). The club's volume last month still picks its slab.
export default function ClubCommission({ club, onSaved }) {
  const can = useCan();
  const edit = can('finance');
  const c = club.commission;
  const init = () => Object.fromEntries(['PICKUP', 'SHIP'].map((t) => [t, c[t].custom ? toRows(c[t].slabs) : null]));
  const [f, setF] = useState(init);
  const { act, toast, run } = useAdminAction(onSaved);
  const body = () => ({ PICKUP: f.PICKUP ? fromRows(f.PICKUP) : null, SHIP: f.SHIP ? fromRows(f.SHIP) : null });
  const changed = JSON.stringify(body()) !== JSON.stringify({ PICKUP: c.PICKUP.custom ? c.PICKUP.slabs : null, SHIP: c.SHIP.custom ? c.SHIP.slabs : null });
  return (
    <section className="card pad stack">
      <div className="spread"><h2>Commission</h2><span className="muted small">₹{Math.round((c.volumeInrCents || 0) / 100).toLocaleString('en-IN')} online last month</span></div>
      <span className="small muted">Armerd’s cut of this club’s goods on online orders. Follow the <Link to="/admin/settings">platform slabs</Link> or agree different ones for this club.</span>
      {!edit && <div className="banner info">Finance or a Super admin changes this.</div>}
      <ErrorBox error={act.error} />
      <div className="grid g2" style={{ gap: 16, alignItems: 'start' }}>
        {['PICKUP', 'SHIP'].map((t) => (
          <div key={t} className="stack" style={{ gap: 8 }}>
            <div className="spread"><strong>{NAMES[t]}</strong><span className="small">Now {(c[t].bps / 100).toFixed(2)}% · slab {c[t].tier}/{c[t].tiers}</span></div>
            <div className="chips">
              <button type="button" className={'chip ' + (!f[t] ? 'on' : '')} disabled={!edit} onClick={() => setF({ ...f, [t]: null })}>Platform slabs</button>
              <button type="button" className={'chip ' + (f[t] ? 'on' : '')} disabled={!edit} onClick={() => setF({ ...f, [t]: f[t] || toRows(c[t].slabs) })}>Custom for this club</button>
            </div>
            {f[t] && <SlabTable name={NAMES[t]} rows={f[t]} disabled={!edit} onChange={(rows) => setF({ ...f, [t]: rows })} />}
            {!f[t] && <span className="small muted">Uses the default slabs: {c[t].slabs.map((s) => `${(s.bps / 100).toFixed(1)}%`).join(' / ')}.</span>}
          </div>
        ))}
      </div>
      {edit && <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={act.busy || !changed} onClick={() => run(`Set commission for ${club.name}`, `/admin/clubs/${club.id}/commission`, body(), { method: 'PUT' })}>Save commission</button>}
      <span className="small muted">A one-row table is a flat rate, whatever the club sells. New rates apply to orders placed from now on.</span>
      {toast}
    </section>
  );
}
