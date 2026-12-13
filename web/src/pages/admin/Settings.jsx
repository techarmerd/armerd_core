import { useEffect, useState } from 'react';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Field, Pill } from '../../components/ui.jsx';
import { useMarketplace } from '../../marketplace.jsx';
import { useAdminAction } from './adminKit.jsx';
import CommissionSlabs from './CommissionSlabs.jsx';

const MODULE_META = [
  ['orders', 'Orders & fulfilment', 'Manage online/pickup order stages, cancellations and counter refunds.'],
  ['members', 'Members & billing', 'Club member accounts, credit limits, payments, statements and POS account charging.'],
  ['onlineStore', 'Online store', 'Club online-shop settings, delivery cut-off, radius and closed days.'],
  ['locations', 'Multi-location stock', 'Split stock across multiple storage locations with per-location tracking and POS location selector.']
];

function ClubModules() {
  const can = useCan();
  const { reloadConfig } = useMarketplace();
  const { data, error, reload } = useApi('/admin/modules');
  const { act, toast, run } = useAdminAction(() => { reload(); reloadConfig(); });
  if (error) return <ErrorBox error={error} />;
  if (!data) return null;
  const mods = data.modules || {};
  return (
    <section className="card pad stack" style={{ maxWidth: 680 }}>
      <div className="stack" style={{ gap: 2 }}>
        <h2>Club portal modules</h2>
        <span className="muted small">Lock or unlock these sections across all club portals immediately without redeploying.</span>
      </div>
      <ErrorBox error={act.error} />
      {MODULE_META.map(([key, label, desc]) => {
        const on = !!mods[key];
        return (
          <div key={key} className="kv" style={{ gap: 12 }}>
            <span className="stack" style={{ gap: 2 }}>
              <span className="row" style={{ gap: 8 }}><strong>{label}</strong><Pill tone={on ? 'lime' : 'warn'}>{on ? 'Unlocked' : 'Locked'}</Pill></span>
              <span className="muted small">{desc}</span>
            </span>
            {can('settings') && (
              <button
                className={'btn small ' + (on ? 'danger' : 'primary')}
                disabled={act.busy}
                onClick={() => run((on ? 'Lock ' : 'Unlock ') + label, '/admin/modules', { [key]: !on }, { method: 'PUT' })}
              >
                {on ? 'Lock' : 'Unlock'}
              </button>
            )}
          </div>
        );
      })}
      {toast}
    </section>
  );
}

// Platform-wide settings, and the commission slabs.
export default function Settings() {
  const can = useCan();
  const { data, error, reload } = useApi('/admin/settings');
  const { act, toast, run } = useAdminAction(reload);
  const [v, setV] = useState({});
  useEffect(() => { if (data) setV(Object.fromEntries(data.map((s) => [s.key, String(s.value)]))); }, [data]);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const values = () => Object.fromEntries(data.map((s) => [s.key, Number(v[s.key])]));
  const changed = data.some((s) => values()[s.key] !== s.value);
  return (
    <>
      <div className="page-head"><div><div className="sub">Platform-wide knobs. Changes apply straight away and are written to the audit log.</div><h1>Settings</h1></div></div>
      {!can('settings') && <div className="banner info">Only a Super admin can change these.</div>}
      <ErrorBox error={act.error} />
      <section className="card pad stack" style={{ maxWidth: 680 }}>
        {data.map((s) => (
          <Field key={s.key} label={s.label}>
            <span className="row" style={{ gap: 8 }}>
              <input className="input" style={{ width: 120 }} inputMode="decimal" disabled={!can('settings')} value={v[s.key] ?? ''} onChange={(e) => setV({ ...v, [s.key]: e.target.value })} />
              <span className="muted">{s.unit}</span>{s.unit === 'miles' && Number(v[s.key]) > 0 && <span className="muted small">≈ {(Number(v[s.key]) * 1.609344).toFixed(1)} km (India, Canada and Australia show km; routing is the same)</span>}
            </span>
          </Field>
        ))}
        {can('settings') && <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={act.busy || !changed} onClick={() => run('Change platform settings', '/admin/settings', { values: values() }, { method: 'PUT' })}>Save settings</button>}
      </section>
      <ClubModules />
      <CommissionSlabs />
      {toast}
    </>
  );
}
