import { useEffect, useState } from 'react';
import { unitOf, distNum, fromUnit } from '../../units.js';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, StatusPill, Pill, Kpi, Modal, Field, useAction } from '../../components/ui.jsx';
import { money, when, titleCase, toCents, SPORTS, COUNTRY_NAMES, periodLabel } from '../../format.js';
import { useAdminAction, TempPassword, COUNTRY_FLAG } from './adminKit.jsx';
import ClubCommission from './ClubCommission.jsx';
import CommissionOrders from '../../components/CommissionOrders.jsx';
import UpiQrField from '../../components/UpiQrField.jsx';

export default function ClubDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const can = useCan();
  const { data: c, error, reload } = useApi('/admin/clubs/' + id);
  const markets = useApi('/admin/markets');
  const { act, toast, run } = useAdminAction(reload);
  const delAct = useAction();
  const [sendBack, setSendBack] = useState(false);
  const [note, setNote] = useState('');
  const [owner, setOwner] = useState(false);
  const [temp, setTemp] = useState(null);
  const [delOpen, setDelOpen] = useState(false);
  const [delReason, setDelReason] = useState('');
  if (error) return <ErrorBox error={error} />;
  if (!c) return <Loading />;
  const cur = c.currency;
  const post = (label, path, body, opts) => run(label, path, body, opts);
  const removeClub = () => delAct.run(async () => {
    const reason = delReason.trim();
    await api(`/admin/clubs/${c.id}`, { method: 'DELETE', body: { reason }, reason });
    nav('/admin/clubs', { replace: true });
  });

  return (
    <>
      <div className="page-head">
        <div><Link to="/admin/clubs" className="small">Clubs</Link><h1>{c.name}</h1><span className="muted">{COUNTRY_FLAG[c.country]} {c.city} · {cur} · armerd.com/store/{c.slug} · joined {when(c.createdAt)}</span></div>
        <div className="row">
          <StatusPill status={c.status} />
          <Link className="btn" to={'/club/' + c.id}>View as club</Link>
          {can('clubs') && c.status === 'LIVE' && <button className="btn danger" disabled={act.busy} onClick={() => post('Pause store', `/admin/clubs/${c.id}/status`, { status: 'PAUSED' })}>Pause store</button>}
          {can('clubs') && c.status === 'PAUSED' && <button className="btn primary" disabled={act.busy} onClick={() => post('Reopen store', `/admin/clubs/${c.id}/status`, { status: 'LIVE' })}>Reopen store</button>}
          {can('clubs') && c.canDelete && <button className="btn danger" disabled={act.busy} onClick={() => { delAct.setError(null); setDelReason(''); setDelOpen(true); }}>Delete club</button>}
          {can('finance') && <button className="btn" disabled={act.busy} onClick={() => post(c.payoutsHeld ? 'Release payouts' : 'Hold payouts', `/admin/clubs/${c.id}/payouts`, { held: !c.payoutsHeld })}>{c.payoutsHeld ? 'Release payouts' : 'Hold payouts'}</button>}
        </div>
      </div>
      <ErrorBox error={act.error} />
      <TempPassword {...(temp || {})} onClose={() => setTemp(null)} />
      {c.payoutsHeld && <div className="banner">Payouts are on hold for this club.</div>}
      {c.status === 'ONBOARDING' && c.reviewNote && <div className="banner">Sent back {c.reviewedAt ? when(c.reviewedAt) : ''} with this feedback: “{c.reviewNote}”</div>}

      {c.status === 'REVIEW' && (
        <section className="card pad stack" style={{ borderColor: 'var(--accent-edge)', background: '#fbfde9' }}>
          <div className="spread" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div className="stack" style={{ gap: 2 }}><h2>Waiting for go-live review</h2><span className="muted small">{c.checklist.filter((i) => i.done).length} of {c.checklist.length} setup steps complete · {c.products} products listed</span></div>
            {can('clubs') ? (
              <div className="row"><button className="btn" disabled={act.busy} onClick={() => setSendBack(true)}>Send back with feedback</button><button className="btn accent" disabled={act.busy} onClick={() => post('Approve go-live', `/admin/clubs/${c.id}/review`, { decision: 'approve' })}>Approve go-live</button></div>
            ) : <span className="muted small">Your role can’t approve clubs.</span>}
          </div>
        </section>
      )}

      <div className="grid g4">
        <Kpi label="GMV, last 30 days" value={money(c.gmv30Cents, cur)} note={`${c.orders30} orders`} />
        <Kpi label="Armerd fees, 30 days" value={money(c.fees30Cents, cur)} />
        <Kpi label="Commission" value={`${(c.commission.PICKUP.bps / 100).toFixed(2)}% · ${(c.commission.SHIP.bps / 100).toFixed(2)}%`} note={`Pickup · delivery${c.commission.custom ? ' · custom for this club' : ''}`} />
        <Kpi label="Payout account" value={c.stripeAccountId ? 'Connected' : 'Missing'} note={c.stripeAccountId || 'Club has not connected payouts'} />
      </div>

      <CommissionOrders path={`/admin/clubs/${c.id}/orders`} csvPath={`/admin/clubs/${c.id}/orders?format=csv`} currency={cur} orderLink={(o) => '/admin/orders?q=A-' + String(o.seq).padStart(5, '0')} />
      <div className="split">
        <div className="stack">
          <section className="card pad stack">
            <h2>Onboarding</h2>
            {c.checklist.map((i) => <div key={i.key} className="kv"><span className="row"><span className={'dot ' + (i.done ? 'done' : '')} />{i.label}</span><span className="muted small">{i.detail || (i.done ? 'Done' : i.required ? 'Required' : 'Optional')}</span></div>)}
          </section>
          <section className="card pad stack">
            <div className="spread"><h2>Team</h2>{can('clubs') && <button className="btn small" onClick={() => setOwner(true)}>Change owner</button>}</div>
            {c.staff.map((s) => <div key={s.id} className="kv"><span>{s.user.name} <span className="muted small">{s.user.email}</span></span><Pill tone={s.role === 'OWNER' ? 'blue' : ''}>{s.role === 'OWNER' ? 'Club admin' : 'Front desk'}</Pill></div>)}
          </section>
          <ClubCommission key={c.id + JSON.stringify(c.commission)} club={c} onSaved={reload} />
          <Payouts rows={c.payouts} />
        </div>
        <div className="stack">
          {can('clubs') && <DetailsEditor key={c.id + c.updatedAt} club={c} markets={markets.data || []} canFee={can('finance')} onSave={(body) => post('Edit club details', `/admin/clubs/${c.id}`, body, { method: 'PATCH' })} onConvertInr={() => post('Convert currency to INR', `/admin/clubs/${c.id}/convert-currency`)} busy={act.busy} />}
          <section className="card pad stack">
            <UpiQrField
              url={c.upiQrUrl}
              canEdit={can('clubs')}
              busy={act.busy}
              onUpload={(dataUrl) => post('Upload UPI scanner', `/admin/clubs/${c.id}/upi-qr`, { dataUrl })}
              onRemove={() => post('Remove UPI scanner', `/admin/clubs/${c.id}/upi-qr`, undefined, { method: 'DELETE' })}
            />
          </section>
          <section className="card pad stack">
            <h2>Activity</h2>
            {c.audits.length === 0 && <span className="muted small">No activity yet.</span>}
            {c.audits.map((a) => <div key={a.id} className="kv small"><span>{titleCase(a.action.replace(/[._]/g, ' '))}{a.target ? ` · ${a.target}` : ''}{a.reason ? ` · ${a.reason}` : ''}</span><span className="muted">{a.actor?.name || 'System'} · {when(a.createdAt)}</span></div>)}
          </section>
        </div>
      </div>

      <Modal open={sendBack} onClose={() => setSendBack(false)} title="Send back with feedback">
        <div className="stack" style={{ gap: 12, minWidth: 'min(480px, 80vw)' }}>
          <span className="muted small">The club sees this on their dashboard and can fix it and submit again.</span>
          <Field label="What needs to change?"><textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Add your return policy and at least 10 products before we can approve." /></Field>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn" onClick={() => setSendBack(false)}>Cancel</button>
            <button className="btn primary" disabled={act.busy || note.trim().length < 5} onClick={async () => { await post('Send club back', `/admin/clubs/${c.id}/review`, { decision: 'reject', note }, { done: () => { setSendBack(false); setNote(''); } }); }}>Send back</button>
          </div>
        </div>
      </Modal>
      <OwnerModal open={owner} onClose={() => setOwner(false)} busy={act.busy} onSave={async (b) => { const r = await post('Change owner', `/admin/clubs/${c.id}/owner`, b); if (r) { setOwner(false); if (r.tempPassword) setTemp({ email: b.email, password: r.tempPassword }); } }} />
      <Modal open={delOpen} onClose={() => setDelOpen(false)} title={`Delete ${c.name}?`}>
        <div className="stack" style={{ gap: 12, minWidth: 'min(480px, 84vw)' }}>
          <span className="muted small">
            This permanently removes <strong>{c.name}</strong> along with its categories, locations, staff links, products, variants, and any unlinked owner login account. Clubs with orders, purchase orders, disputes, or payouts cannot be deleted.
          </span>
          <Field label="Reason (shown in the audit log)">
            <input value={delReason} onChange={(e) => setDelReason(e.target.value)} placeholder="e.g. Duplicate or test club onboarding" autoFocus />
          </Field>
          <ErrorBox error={delAct.error} />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn" onClick={() => setDelOpen(false)}>Cancel</button>
            <button className="btn danger" disabled={delAct.busy || delReason.trim().length < 3} onClick={removeClub}>
              {delAct.busy ? 'Deleting…' : 'Delete club permanently'}
            </button>
          </div>
        </div>
      </Modal>
      {toast}
    </>
  );
}

function Payouts({ rows }) {
  return (
    <section className="card pad stack">
      <h2>Recent payouts</h2>
      {rows.length === 0 && <span className="muted small">None yet.</span>}
      {rows.map((p) => (
        <div key={p.id} className="kv small"><span>{periodLabel(p.periodStart, p.periodEnd)} · net {money(p.netCents, p.currency)}</span><Pill tone={p.status === 'PAID' ? 'lime' : p.status === 'HELD' ? 'warn' : ''}>{titleCase(p.status)}</Pill></div>
      ))}
    </section>
  );
}

function DetailsEditor({ club, markets, canFee, onSave, onConvertInr, busy }) {
  const init = () => ({ name: club.name, lat: club.lat ?? '', lng: club.lng ?? '', city: club.city || '', country: club.country || '', postcode: club.postcode || '', deliveryRadiusMi: distNum(club.deliveryRadiusMi, club.country), tax: (club.taxRateBps / 100).toFixed(2), ship: (club.shipFeeCents / 100).toFixed(2), returnWindowDays: club.returnWindowDays, sports: club.sports, addressLine: club.addressLine || '', phone: club.phone || '', hours: club.hours || '' });
  const [f, setF] = useState(init);
  useEffect(() => setF(init()), [club.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const save = () => onSave({
    name: f.name, city: f.city, country: f.country, postcode: f.postcode, deliveryRadiusMi: Math.round(fromUnit(f.deliveryRadiusMi, f.country) * 100) / 100, taxRateBps: Math.round(Number(f.tax) * 100),
    shipFeeCents: toCents(f.ship), returnWindowDays: Number(f.returnWindowDays), sports: f.sports,
    ...(f.lat !== '' && f.lng !== '' && (Number(f.lat) !== club.lat || Number(f.lng) !== club.lng) && { lat: Number(f.lat), lng: Number(f.lng) }),
    addressLine: f.addressLine.trim() || null, phone: f.phone.trim() || null, hours: f.hours.trim() || null
  });
  return (
    <section className="card pad stack">
      <h2>Club details</h2>
      <div className="grid g2" style={{ gap: 12 }}>
        <Field label="Name"><input value={f.name} onChange={set('name')} /></Field>
        <Field label="City"><input value={f.city} onChange={set('city')} /></Field>
        <Field label="Country"><select value={f.country} onChange={set('country')}>{markets.map((m) => <option key={m.code} value={m.code}>{m.name}</option>)}</select></Field>
        <Field label="Postcode / pincode" hint="Moving it re-places the club on the map"><input value={f.postcode} onChange={set('postcode')} /></Field>
        <Field label={`Same-day delivery radius (${unitOf(f.country)})`}><input type="number" min="1" max="60" step="0.5" value={f.deliveryRadiusMi} onChange={set('deliveryRadiusMi')} /></Field>
        <Field label="Sales tax %"><input inputMode="decimal" value={f.tax} onChange={set('tax')} /></Field>
        <Field label={`Delivery fee (${club.currency})`}><input inputMode="decimal" value={f.ship} onChange={set('ship')} /></Field>
        <Field label="Return window (days)"><input type="number" min="0" value={f.returnWindowDays} onChange={set('returnWindowDays')} /></Field>
        <Field label="Currency" hint={club.currency === 'INR' ? 'Set by the country; prices are not converted' : 'Convert existing USD/foreign prices to INR using the Market FX rate'}>
          <div className="row" style={{ gap: 8 }}>
            <input value={club.currency} disabled style={{ flex: 1 }} />
            {club.currency !== 'INR' && onConvertInr && (
              <button type="button" className="btn small" disabled={busy} onClick={onConvertInr}>Convert to INR</button>
            )}
          </div>
        </Field>
        <Field label="Latitude" hint={club.lat != null ? undefined : 'Not set'}><input inputMode="decimal" value={f.lat} onChange={set('lat')} /></Field>
        <Field label="Longitude" hint={club.lat != null ? 'Check it: https://www.google.com/maps?q=' + club.lat + ',' + club.lng : undefined}><input inputMode="decimal" value={f.lng} onChange={set('lng')} /></Field>
        <Field label="Street address"><input value={f.addressLine} onChange={set('addressLine')} /></Field>
        <Field label="Shop phone"><input value={f.phone} onChange={set('phone')} /></Field>
        <Field label="Opening hours"><textarea rows={3} value={f.hours} onChange={set('hours')} /></Field>
      </div>
      <div className="field">Sports<div className="chips">{SPORTS.map((s) => <button type="button" key={s} className={'chip ' + (f.sports.includes(s) ? 'on' : '')} aria-pressed={f.sports.includes(s)} onClick={() => setF({ ...f, sports: f.sports.includes(s) ? f.sports.filter((x) => x !== s) : [...f.sports, s] })}>{s}</button>)}</div></div>
      <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={busy || !f.sports.length} onClick={save}>Save changes</button>
    </section>
  );
}

function OwnerModal({ open, onClose, onSave, busy }) {
  const [f, setF] = useState({ email: '', name: '' });
  return (
    <Modal open={open} onClose={onClose} title="Change the club owner">
      <div className="stack" style={{ gap: 12, minWidth: 'min(460px, 80vw)' }}>
        <span className="muted small">The new owner becomes the club admin. The current owner stays on as front desk. If the email has no account yet, we create one.</span>
        <Field label="New owner’s email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Their name" hint="Only needed for a new account"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={busy || !f.email} onClick={() => onSave({ email: f.email, ...(f.name && { name: f.name }) })}>Make owner</button></div>
      </div>
    </Modal>
  );
}
