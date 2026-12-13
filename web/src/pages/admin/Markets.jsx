import { useState } from 'react';
import { dist, unitOf, distNum, fromUnit } from '../../units.js';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Pill, Modal, Field, Kpi } from '../../components/ui.jsx';
import { COUNTRY_FLAG, useAdminAction } from './adminKit.jsx';

// Countries Armerd operates in. Currency and tax set the defaults for NEW clubs there; the FX rate is only
// used to add clubs' money up into one USD figure on admin dashboards. Switching a market off hides its clubs.
export default function Markets() {
  const can = useCan();
  const { data, error, reload } = useApi('/admin/markets');
  const { act, toast, run } = useAdminAction(reload);
  const [edit, setEdit] = useState(null); // market | 'new'
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const toggle = (m) => run(`${m.enabled ? 'Switch off' : 'Switch on'} ${m.name}`, `/admin/markets/${m.code}`, { enabled: !m.enabled }, { method: 'PUT' });
  const toggleCity = (m, c) => run(`${c.enabled !== false ? 'Switch off' : 'Switch on'} ${c.city}`, `/admin/markets/${m.code}/cities`, { city: c.city, enabled: c.enabled === false }, { method: 'PUT' });
  return (
    <>
      <div className="page-head"><div><div className="sub">Where Armerd operates: currency, default tax, delivery reach and exchange rates</div><h1>Markets</h1></div>
        {can('markets') && <button className="btn primary" onClick={() => setEdit('new')}>Add market</button>}</div>
      <div className="grid g4">
        <Kpi label="Markets" value={data.length} note={`${data.filter((m) => m.enabled).length} switched on`} />
        <Kpi label="Clubs" value={data.reduce((s, m) => s + m.clubs, 0)} note={`${data.reduce((s, m) => s + m.liveClubs, 0)} live`} />
        <Kpi label="Currencies" value={new Set(data.map((m) => m.currency)).size} note={[...new Set(data.map((m) => m.currency))].join(' · ')} />
        <Kpi label="Cities with clubs" value={data.reduce((s, m) => s + m.cities.length, 0)} note={`${data.reduce((s, m) => s + m.cities.filter((c) => c.enabled !== false).length, 0)} active`} />
      </div>
      <ErrorBox error={act.error} />
      <div className="grid g2">
        {data.map((m) => (
          <section key={m.code} className="card pad stack" style={{ opacity: m.enabled ? 1 : 0.65 }}>
            <div className="spread">
              <h2>{COUNTRY_FLAG[m.code] || ''} {m.name}</h2>
              <span className="row" style={{ gap: 8 }}><Pill tone={m.enabled ? 'lime' : 'warn'}>{m.enabled ? 'On' : 'Off'}</Pill>{can('markets') && <><button className="btn small" onClick={() => setEdit(m)}>Edit</button><button className={'btn small ' + (m.enabled ? 'danger' : '')} disabled={act.busy} onClick={() => toggle(m)}>{m.enabled ? 'Switch off' : 'Switch on'}</button></>}</span>
            </div>
            <div className="stack" style={{ gap: 0 }}>
              <div className="kv"><span>Currency</span><strong>{m.currency}</strong></div>
              <div className="kv"><span>To USD</span><span>1 {m.currency} = ${m.fxToUsd}</span></div>
              <div className="kv"><span>Default tax</span><span>{(m.taxBps / 100).toFixed(2)}%</span></div>
              <div className="kv"><span>Delivery reach</span><span>{dist(m.deliveryRadiusMi, m.code)}</span></div>
              <div className="kv"><span>Rider pay</span><span>{(m.riderBaseCents / 100).toFixed(2)} + {(m.riderPerMileCents / 100).toFixed(2)} / {unitOf(m.code)}</span></div>
            </div>
            <div className="kv"><span>Clubs</span><span>{m.liveClubs} live · {m.clubs} total</span></div>
            {m.mismatched > 0 && <div className="banner">{m.mismatched} club{m.mismatched > 1 ? 's here price' : ' here prices'} in a different currency than this market.</div>}
            {m.cities.length > 0 && can('markets') && <span className="small muted">Cities (click to switch on or off)</span>}
            <div className="chips">
              {m.cities.map((c) => (
                can('markets') && c.city !== 'Unknown'
                  ? <button key={c.city} type="button" className={'chip' + (c.enabled !== false ? ' on' : '')} style={c.enabled === false ? { opacity: 0.65 } : undefined} disabled={act.busy} aria-pressed={c.enabled !== false} onClick={() => toggleCity(m, c)}>{c.city}{c.clubs > 1 ? ` · ${c.clubs}` : ''} · {c.enabled !== false ? 'On' : 'Off'}</button>
                  : <span key={c.city} className={'pill ' + (c.enabled === false ? 'warn' : '')}>{c.city}{c.clubs > 1 ? ` · ${c.clubs}` : ''}{c.enabled === false ? ' · Off' : ''}</span>
              ))}
              {m.cities.length === 0 && <span className="muted small">No clubs yet.</span>}
            </div>
            {!m.enabled
              ? <span className="small muted">Clubs in this market are hidden from players and can’t take online orders.</span>
              : m.cities.some((c) => c.enabled === false) && (
                <span className="small muted">Switched-off cities are hidden from players and their venues can’t take online orders.</span>
              )}
          </section>
        ))}
      </div>
      <MarketModal market={edit} onClose={() => setEdit(null)} busy={act.busy} onSave={async (isNew, f) => {
        const body = { name: f.name, currency: f.currency, fxToUsd: Number(f.fxToUsd), taxBps: Math.round(Number(f.tax) * 100), deliveryRadiusMi: Math.round(fromUnit(f.radius, f.code) * 100) / 100, riderBaseCents: Math.round(Number(f.riderBase) * 100), riderPerMileCents: Math.round(Number(f.riderMile) * 100), enabled: f.enabled, ...(isNew && { code: f.code }) };
        const r = await run(isNew ? `Add market ${f.name}` : `Edit ${f.name}`, isNew ? '/admin/markets' : `/admin/markets/${f.code}`, body, { method: isNew ? 'POST' : 'PUT' });
        if (r) setEdit(null);
      }} />
      {toast}
    </>
  );
}

function MarketModal({ market, onClose, onSave, busy }) {
  const isNew = market === 'new';
  const [f, setF] = useState(null);
  const cur = isNew ? { code: '', name: '', currency: 'USD', fxToUsd: '1', tax: '0', radius: '24', riderBase: '4.00', riderMile: '1.00', enabled: true } : market && { code: market.code, name: market.name, currency: market.currency, fxToUsd: String(market.fxToUsd), tax: (market.taxBps / 100).toFixed(2), radius: distNum(market.deliveryRadiusMi, market.code), riderBase: ((market.riderBaseCents ?? 400) / 100).toFixed(2), riderMile: ((market.riderPerMileCents ?? 100) / 100).toFixed(2), enabled: market.enabled };
  const v = f && f.__for === market ? f : cur && { ...cur, __for: market };
  if (!market) return <Modal open={false} onClose={onClose} title="" />;
  const set = (k) => (e) => setF({ ...v, [k]: e.target.value, __for: market });
  return (
    <Modal open onClose={() => { setF(null); onClose(); }} title={isNew ? 'Add a market' : `Edit ${market.name}`}>
      <div className="stack" style={{ gap: 12, minWidth: 'min(520px, 84vw)' }}>
        <span className="muted small">Currency and tax here are defaults for new clubs. Existing clubs and their prices are not changed.</span>
        <div className="grid g2" style={{ gap: 12 }}>
          <Field label="Country name"><input value={v.name} onChange={set('name')} /></Field>
          <Field label="Country code" hint="Two letters, e.g. IN"><input value={v.code} disabled={!isNew} maxLength={2} onChange={set('code')} /></Field>
          <Field label="Currency" hint="ISO code, e.g. INR"><input value={v.currency} maxLength={3} onChange={set('currency')} /></Field>
          <Field label="1 unit = how many USD"><input inputMode="decimal" value={v.fxToUsd} onChange={set('fxToUsd')} /></Field>
          <Field label="Default sales tax %"><input inputMode="decimal" value={v.tax} onChange={set('tax')} /></Field>
          <Field label={`Same-day delivery reach (${unitOf(v.code)})`}><input type="number" min="1" max="60" step="0.5" value={v.radius} onChange={set('radius')} /></Field>
          <Field label="Rider pay per delivery" hint="In this market’s currency"><input inputMode="decimal" value={v.riderBase} onChange={set('riderBase')} /></Field>
          <Field label={`Rider pay per route ${unitOf(v.code)}`} hint="In this market’s currency"><input inputMode="decimal" value={v.riderMile} onChange={set('riderMile')} /></Field>
        </div>
        <label className="check"><input type="checkbox" checked={v.enabled} onChange={(e) => setF({ ...v, enabled: e.target.checked, __for: market })} />Market is on (clubs are visible and can take orders)</label>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={() => { setF(null); onClose(); }}>Cancel</button><button className="btn primary" disabled={busy || !v.name || v.code.length !== 2 || v.currency.length !== 3} onClick={() => onSave(isNew, v)}>{isNew ? 'Add market' : 'Save'}</button></div>
      </div>
    </Modal>
  );
}
