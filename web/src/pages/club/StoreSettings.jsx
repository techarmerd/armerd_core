import { useEffect, useState } from 'react';
import { unitOf, distNum, fromUnit } from '../../units.js';
import { Link } from 'react-router-dom';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useApi, Loading, ErrorBox, Field, useAction, useToast, Pill } from '../../components/ui.jsx';
import { money, toCents } from '../../format.js';

const ZONES = ['America/Los_Angeles', 'America/Denver', 'America/Chicago', 'America/New_York', 'America/Toronto', 'America/Vancouver', 'America/Edmonton', 'Europe/London', 'Asia/Kolkata', 'Australia/Perth', 'Australia/Adelaide', 'Australia/Brisbane', 'Australia/Sydney', 'Australia/Melbourne', 'UTC'];

// The club's own controls over its online shop. Changes apply straight away.
export default function StoreSettings() {
  const { club, reloadClub } = useClub();
  const capi = useClubApi();
  const { data, error, reload } = useApi(`/clubs/${club.id}/store-settings`);
  const [f, setF] = useState(null);
  const [closed, setClosed] = useState({ date: '', note: '' });
  const act = useAction();
  const [toast, showToast] = useToast();
  useEffect(() => {
    if (data) setF({
      onlineOrders: data.onlineOrders, pauseNote: data.pauseNote || '', pickupEnabled: data.pickupEnabled, deliveryEnabled: data.deliveryEnabled,
      minOrder: data.minOrderCents ? (data.minOrderCents / 100).toFixed(2) : '', deliveryCutoff: data.deliveryCutoff || '', timezone: data.timezone,
      deliveryRadiusMi: distNum(data.deliveryRadiusMi ?? club.deliveryRadiusMi, data.country), returnInstructions: data.returnInstructions || '', maxStaffDiscountPct: String(data.maxStaffDiscountPct)
    });
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <ErrorBox error={error} />;
  if (!data || !f) return <Loading />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const zones = ZONES.includes(f.timezone) ? ZONES : [f.timezone, ...ZONES];

  const save = () => act.run(async () => {
    await capi.patch('/store-settings', {
      onlineOrders: f.onlineOrders, pauseNote: f.pauseNote.trim() || null, pickupEnabled: f.pickupEnabled, deliveryEnabled: f.deliveryEnabled,
      minOrderCents: f.minOrder ? toCents(f.minOrder) : 0, deliveryCutoff: f.deliveryCutoff || null, timezone: f.timezone,
      deliveryRadiusMi: Math.round(fromUnit(f.deliveryRadiusMi, data.country) * 100) / 100, returnInstructions: f.returnInstructions.trim() || null, maxStaffDiscountPct: Number(f.maxStaffDiscountPct)
    });
    showToast('Saved. Players see the change now.'); await Promise.all([reload(), reloadClub()]);
  });

  return (
    <>
      <div className="page-head"><div><div className="sub">Your online shop, your rules. Players see changes immediately.</div><h1>Online store</h1></div>
        <button className="btn primary" disabled={act.busy} onClick={save}>Save changes</button></div>
      <ErrorBox error={act.error} />

      <section className={'card pad stack' + (f.onlineOrders ? '' : ' paused-card')}>
        <div className="spread"><h2>Online orders</h2><Pill tone={f.onlineOrders ? 'lime' : 'warn'}>{f.onlineOrders ? 'Taking orders' : 'Paused'}</Pill></div>
        <label className="check"><input type="checkbox" checked={f.onlineOrders} onChange={(e) => setF({ ...f, onlineOrders: e.target.checked })} /><span><strong>Take online orders</strong><br /><span className="small muted">Switch off for a stocktake, a holiday or a very busy day. Your shop disappears from the player shop until you turn it back on, and in-store sales carry on as normal.</span></span></label>
        {!f.onlineOrders && <Field label="Message for players" hint="Shown if someone opens your shop while it’s paused"><input value={f.pauseNote} maxLength={200} onChange={set('pauseNote')} placeholder="Back tomorrow at 9am" /></Field>}
      </section>

      <section className="card pad stack">
        <h2>Pickup and delivery</h2>
        <label className="check"><input type="checkbox" checked={f.pickupEnabled} onChange={(e) => setF({ ...f, pickupEnabled: e.target.checked })} /><span><strong>Free pickup</strong><br /><span className="small muted">Players collect at your desk with their pickup code.</span></span></label>
        <label className="check"><input type="checkbox" checked={f.deliveryEnabled} onChange={(e) => setF({ ...f, deliveryEnabled: e.target.checked })} /><span><strong>Same-day delivery</strong><br /><span className="small muted">To addresses near the club, in your country.</span></span></label>
        <div className="grid g3" style={{ gap: 12 }}>
          <Field label={`Delivery radius (${unitOf(data.country)})`} hint={unitOf(data.country) === 'km' ? '1–60' : '1–40'}><input type="number" min="1" max={unitOf(data.country) === 'km' ? 60 : 40} step="0.5" value={f.deliveryRadiusMi} onChange={set('deliveryRadiusMi')} /></Field>
          <Field label="Same-day cut-off" hint="Delivery orders after this time aren’t accepted"><input type="time" value={f.deliveryCutoff} onChange={set('deliveryCutoff')} /></Field>
          <Field label={`Minimum online order (${club.currency})`} hint="Before tax, after discounts"><input inputMode="decimal" value={f.minOrder} onChange={set('minOrder')} placeholder="None" /></Field>
        </div>
        <Field label="Your timezone" hint="Cut-off times and closed days follow it"><select value={f.timezone} onChange={set('timezone')}>{zones.map((z) => <option key={z}>{z}</option>)}</select></Field>
        <span className="small muted">Opening hours, phone and address are under <Link to={`/club/${club.id}/team`}>Team &amp; settings</Link>.</span>
      </section>

      <section className="card pad stack">
        <h2>Closed days</h2>
        <span className="muted small">On a closed day there’s no same-day delivery and players see a notice. Pickup orders can still be placed for the next day.</span>
        {data.closedDays.length === 0 && <span className="muted small">No closed days coming up.</span>}
        {data.closedDays.map((d) => (
          <div key={d.id} className="kv"><span><strong>{new Date(d.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</strong>{d.note ? ' · ' + d.note : ''}</span>
            <button className="btn small danger" disabled={act.busy} onClick={() => act.run(async () => { await capi.del('/closed-days/' + d.id); await reload(); })}>Remove</button></div>
        ))}
        <div className="row">
          <input className="input" type="date" aria-label="Closed date" min={data.today} value={closed.date} onChange={(e) => setClosed({ ...closed, date: e.target.value })} />
          <input className="input" style={{ width: 220 }} aria-label="Reason" placeholder="Reason (optional)" value={closed.note} onChange={(e) => setClosed({ ...closed, note: e.target.value })} />
          <button className="btn" disabled={act.busy || !closed.date} onClick={() => act.run(async () => { await capi.post('/closed-days', { date: closed.date, note: closed.note || undefined }); setClosed({ date: '', note: '' }); await reload(); })}>Add closed day</button>
        </div>
      </section>

      <section className="card pad stack">
        <h2>Returns and the till</h2>
        <Field label="Return instructions" hint="Printed on the return slip players take to the club"><textarea rows={3} maxLength={500} value={f.returnInstructions} onChange={set('returnInstructions')} placeholder="Bring the item unused in its packaging to the pro shop desk." /></Field>
        <Field label="Front desk discount limit (%)" hint={`Front desk can discount a sale by up to this. You can discount any amount. Currency: ${club.currency}`}><input type="number" min="0" max="100" style={{ maxWidth: 120 }} value={f.maxStaffDiscountPct} onChange={set('maxStaffDiscountPct')} /></Field>
      </section>
      {toast}
    </>
  );
}
