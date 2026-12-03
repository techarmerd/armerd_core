import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth, useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, StatusPill, Pill, Modal, Field } from '../../components/ui.jsx';
import { money, when, SPORTS, COUNTRY_NAMES } from '../../format.js';
import { useAdminAction, TempPassword, COUNTRY_FLAG } from './adminKit.jsx';

export default function Clubs() {
  const [status, setStatus] = useState('');
  const [country, setCountry] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const can = useCan();
  const nav = useNavigate();
  const { data, error, reload } = useApi(`/admin/clubs?status=${status}&country=${country}&q=${encodeURIComponent(q)}`);
  const markets = useApi('/admin/markets');
  return (
    <>
      <div className="page-head"><div><div className="sub">Review go-live requests, pause stores, hold payouts, set up clubs</div><h1>Clubs &amp; onboarding</h1></div>
        <div className="row">
          <input className="input" style={{ width: 240 }} type="search" aria-label="Search clubs" placeholder="Search name or city" value={q} onChange={(e) => setQ(e.target.value)} />
          {can('clubs') && <button className="btn primary" onClick={() => setOpen(true)}>New club</button>}
        </div></div>
      <div className="filters-row">
        <div className="chips">{['', 'LIVE', 'REVIEW', 'ONBOARDING', 'PAUSED'].map((s) => <button key={s || 'all'} className={'chip ' + (status === s ? 'on' : '')} onClick={() => setStatus(s)}>{s ? s.charAt(0) + s.slice(1).toLowerCase() : 'All'}</button>)}</div>
        <select aria-label="Country" value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">All countries</option>
          {(markets.data || []).map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}
        </select>
      </div>
      <ErrorBox error={error} />
      {!data ? <Loading /> : (
        <div className="card table-wrap">
          <table className="t">
            <thead><tr><th>Club</th><th>Status</th><th className="num">GMV 7 days</th><th className="num">Open online</th><th className="num">Late</th><th>Payouts</th><th>Joined</th></tr></thead>
            <tbody>{data.map((c) => (
              <tr key={c.id} className="clickable" onClick={() => nav('/admin/clubs/' + c.id)}>
                <td><Link to={'/admin/clubs/' + c.id} style={{ color: 'var(--ink)', textDecoration: 'none', fontWeight: 500 }}>{c.name}</Link><div className="muted small">{COUNTRY_FLAG[c.country] || ''} {c.city} · {c.sports.join(', ')}</div></td>
                <td><StatusPill status={c.status} /></td>
                <td className="num">{money(c.gmv7Cents, c.currency)}</td>
                <td className="num">{c.openOrders}</td>
                <td className="num">{c.lateOrders ? <Pill tone="warn">{c.lateOrders}</Pill> : 0}</td>
                <td>{c.payoutsHeld ? <Pill tone="warn">Held</Pill> : c.stripeAccountId ? <Pill tone="blue">Active</Pill> : <Pill>Not connected</Pill>}</td>
                <td className="muted small">{when(c.createdAt)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <NewClub open={open} onClose={() => setOpen(false)} markets={markets.data || []} onCreated={() => { reload(); }} />
    </>
  );
}

function NewClub({ open, onClose, markets, onCreated }) {
  const { user } = useAuth();
  const blank = { name: '', city: '', country: 'US', postcode: '', sports: [], ownerName: '', ownerEmail: '', status: 'ONBOARDING' };
  const [f, setF] = useState(blank);
  const [created, setCreated] = useState(null);
  const { act, toast, run } = useAdminAction();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    const res = await run('Create club ' + f.name, '/admin/clubs', f);
    if (res) { setCreated({ email: f.ownerEmail, password: res.tempPassword, located: res.located, id: res.club.id }); onCreated(); setF(blank); }
  };
  return (
    <Modal open={open} onClose={() => { setCreated(null); onClose(); }} title="Create a club for someone">
      <div className="stack" style={{ gap: 12, minWidth: 'min(560px, 82vw)' }}>
        {created ? (
          <>
            <div className="banner info">Club created{created.located ? '' : ', but the postcode could not be placed on the map. Fix it on the club page.'}.</div>
            {created.password ? <TempPassword email={created.email} password={created.password} onClose={() => setCreated(null)} /> : <span className="muted small">{created.email} already had an account, so they sign in with their existing password.</span>}
            <div className="row" style={{ justifyContent: 'flex-end' }}><Link className="btn primary" to={'/admin/clubs/' + created.id}>Open the club</Link></div>
          </>
        ) : (
          <>
            <span className="muted small">Creates the club, its first stock location and an owner login. {user?.name}, your reason below is kept in the audit log.</span>
            <div className="grid g2" style={{ gap: 12 }}>
              <Field label="Club name"><input value={f.name} onChange={set('name')} /></Field>
              <Field label="City"><input value={f.city} onChange={set('city')} /></Field>
              <Field label="Country"><select value={f.country} onChange={set('country')}>{markets.filter((m) => m.enabled).map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}</select></Field>
              <Field label="Postcode / pincode" hint="Places the club on the map"><input value={f.postcode} onChange={set('postcode')} /></Field>
              <Field label="Owner name"><input value={f.ownerName} onChange={set('ownerName')} /></Field>
              <Field label="Owner email"><input type="email" value={f.ownerEmail} onChange={set('ownerEmail')} /></Field>
            </div>
            <div className="field">Sports<div className="chips">{SPORTS.map((s) => <button type="button" key={s} className={'chip ' + (f.sports.includes(s) ? 'on' : '')} aria-pressed={f.sports.includes(s)} onClick={() => setF({ ...f, sports: f.sports.includes(s) ? f.sports.filter((x) => x !== s) : [...f.sports, s] })}>{s}</button>)}</div></div>
            <label className="check"><input type="checkbox" checked={f.status === 'LIVE'} onChange={(e) => setF({ ...f, status: e.target.checked ? 'LIVE' : 'ONBOARDING' })} />Make the store live now (skip go-live review)</label>
            <ErrorBox error={act.error} />
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn" onClick={onClose}>Cancel</button>
              <button className="btn primary" disabled={act.busy || !f.name || !f.city || !f.postcode || !f.ownerName || !f.ownerEmail || !f.sports.length} onClick={submit}>Create club</button>
            </div>
          </>
        )}
      </div>
      {toast}
    </Modal>
  );
}
