import { useState } from 'react';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useApi, Loading, ErrorBox, Pill, useAction, useToast, Field } from '../../components/ui.jsx';
import { SPORTS, toCents, when, titleCase } from '../../format.js';

const ROLE_NOTE = { OWNER: 'Club admin: everything', STAFF: 'Front desk: POS, orders, stringing, returns, stock, members' };
const ROLE_NAME = { OWNER: 'Club admin', STAFF: 'Front desk / manager' };

export default function Team() {
  const { club, reloadClub } = useClub();
  const capi = useClubApi();
  const staff = useApi(`/clubs/${club.id}/staff`);
  const canManage = club.role === 'OWNER'; // this page is admin-only (see OwnerOnly in App.jsx)
  const activity = useApi(canManage ? `/clubs/${club.id}/activity` : null);
  const [invite, setInvite] = useState({ name: '', email: '', role: 'STAFF' });
  const [temp, setTemp] = useState(null);
  const [settings, setSettings] = useState({
    name: club.name, city: club.city || '', sports: club.sports,
    tax: (club.taxRateBps / 100).toFixed(2), returnWindowDays: club.returnWindowDays, ship: (club.shipFeeCents / 100).toFixed(2),
    addressLine: club.addressLine || '', postcode: club.postcode || '', lat: club.lat ?? null, lng: club.lng ?? null, phone: club.phone || '', hours: club.hours || ''
  });
  const [location, setLocation] = useState('');
  const act = useAction();
  const [toast, showToast] = useToast();

  const sendInvite = () => act.run(async () => {
    const r = await capi.post('/staff', invite);
    setTemp(r.tempPassword ? { email: invite.email, password: r.tempPassword } : null);
    setInvite({ name: '', email: '', role: 'STAFF' });
    showToast('Invited'); staff.reload();
  });
  const remove = (s) => act.run(async () => {
    if (!window.confirm(`Remove ${s.user.name} from ${club.name}?`)) return;
    await capi.del('/staff/' + s.id); staff.reload();
  });
  const saveSettings = () => act.run(async () => {
    await capi.patch('/settings', {
      name: settings.name, city: settings.city, sports: settings.sports,
      ...(settings.postcode.trim() && settings.postcode.trim() !== (club.postcode || '') && { postcode: settings.postcode.trim() }),
      ...(settings.lat != null && (settings.lat !== club.lat || settings.lng !== club.lng) && { lat: settings.lat, lng: settings.lng }),
      addressLine: settings.addressLine.trim() || null, phone: settings.phone.trim() || null, hours: settings.hours.trim() || null,
      taxRateBps: Math.round(Number(settings.tax) * 100), returnWindowDays: Number(settings.returnWindowDays), shipFeeCents: toCents(settings.ship)
    });
    showToast('Settings saved'); reloadClub();
  });
  const addLocation = () => act.run(async () => { await capi.post('/locations', { name: location }); setLocation(''); reloadClub(); });
  const toggleSport = (s) => setSettings((x) => ({ ...x, sports: x.sports.includes(s) ? x.sports.filter((y) => y !== s) : [...x.sports, s] }));

  return (
    <>
      <div className="page-head"><div><div className="sub">People, store rules and a log of every change</div><h1>Team &amp; settings</h1></div></div>
      <ErrorBox error={act.error} />
      <section className="card pad stack">
        <h2>Two access levels</h2>
        <div className="grid g2" style={{ gap: 16 }}>
          <div className="stack" style={{ gap: 4 }}><strong>Club admin (owner)</strong><span className="muted small">Everything: team and settings, payouts, purchasing and costs, member billing and statements, bulk imports, archiving products and the activity log.</span></div>
          <div className="stack" style={{ gap: 4 }}><strong>Front desk / manager</strong><span className="muted small">Day-to-day counter work: point of sale, orders and pickups, stringing, returns and damages, stock and adding catalogue items, and members. Can’t see what you pay for stock, or change settings, team or billing.</span></div>
        </div>
      </section>
      <div className="split">
        <section className="card">
          <div className="card-head"><h2>Staff</h2></div>
          {!staff.data ? <Loading /> : staff.data.map((s) => (
            <div key={s.id} className="listrow" style={{ cursor: 'default' }}>
              <span className="stack" style={{ gap: 2 }}><strong style={{ fontWeight: 500 }}>{s.user.name}</strong><span className="muted small">{s.user.email}</span></span>
              <span className="row"><span className="stack" style={{ gap: 2, alignItems: 'flex-end' }}><Pill>{ROLE_NAME[s.role] || titleCase(s.role)}</Pill><span className="muted small">{ROLE_NOTE[s.role]}</span></span>
                {club.role === 'OWNER' && s.role !== 'OWNER' && <button className="btn small danger" onClick={() => remove(s)}>Remove</button>}</span>
            </div>
          ))}
          {canManage && (
            <div className="stack" style={{ padding: 16 }}>
              <h3>Invite someone</h3>
              <div className="grid g3" style={{ gap: 10 }}>
                <Field label="Name"><input value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} /></Field>
                <Field label="Email"><input type="email" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} /></Field>
                <Field label="Role"><select value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}><option value="STAFF">Front desk / manager</option></select></Field>
              </div>
              <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={act.busy || !invite.email || invite.name.length < 2} onClick={sendInvite}>Send invite</button>
              {temp && <div className="banner info">New account created. Share these once: {temp.email} · temporary password <span className="mono">{temp.password}</span></div>}
            </div>
          )}
        </section>
        <section className="card pad stack">
          <h2>Store settings</h2>
          <div className="grid g2" style={{ gap: 12 }}>
            <Field label="Club name"><input value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value })} /></Field>
            <Field label="City"><input value={settings.city} onChange={(e) => setSettings({ ...settings, city: e.target.value })} /></Field>
            <Field label="Sales tax %"><input inputMode="decimal" value={settings.tax} onChange={(e) => setSettings({ ...settings, tax: e.target.value })} /></Field>
            <Field label="Return window (days)"><input type="number" min="0" value={settings.returnWindowDays} onChange={(e) => setSettings({ ...settings, returnWindowDays: e.target.value })} /></Field>
            <Field label="Flat shipping fee $"><input inputMode="decimal" value={settings.ship} onChange={(e) => setSettings({ ...settings, ship: e.target.value })} /></Field>
$1            <div className="stack" style={{ gap: 6 }}>
              <span className="small">{settings.lat != null ? <>Location set: <span className="mono">{settings.lat.toFixed(5)}, {settings.lng.toFixed(5)}</span> · <a href={`https://www.google.com/maps?q=${settings.lat},${settings.lng}`} target="_blank" rel="noreferrer">check on the map</a></> : <strong>Location not set yet. Players can’t find your club until it is.</strong>}</span>
              <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => { if (!navigator.geolocation) { alert('This device can’t share its location.'); return; } navigator.geolocation.getCurrentPosition((p) => setSettings((x) => ({ ...x, lat: p.coords.latitude, lng: p.coords.longitude })), () => alert('Location is blocked. Allow it for this site and try again.'), { enableHighAccuracy: true, timeout: 15000 }); }}>Use this device’s location</button>
              <span className="small muted">Do this on a phone or tablet while you’re at the club, then Save. It’s the most accurate way to place the club on the map.</span>
            </div>
            <Field label="Street address" hint="Players see this when they collect an order"><input value={settings.addressLine} onChange={(e) => setSettings({ ...settings, addressLine: e.target.value })} /></Field>
            <Field label="Shop phone"><input type="tel" value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} /></Field>
            <Field label="Opening hours" hint="One line per day range, e.g. Mon–Fri 9:00–20:00"><textarea rows={3} value={settings.hours} onChange={(e) => setSettings({ ...settings, hours: e.target.value })} /></Field>
          </div>
          <div className="field">Sports<div className="chips">{SPORTS.map((s) => <button key={s} type="button" className={'chip ' + (settings.sports.includes(s) ? 'on' : '')} aria-pressed={settings.sports.includes(s)} onClick={() => toggleSport(s)}>{s}</button>)}</div></div>
          <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={!canManage || act.busy} onClick={saveSettings}>Save settings</button>
          <h3>Stock locations</h3>
          {club.locations.map((l) => <div key={l.id} className="kv"><span>{l.name}</span><span className="muted small">{l.isDefault ? 'Default · online orders ship from here' : ''}</span></div>)}
          {canManage && <div className="row"><input className="input" style={{ width: 220 }} aria-label="New location name" placeholder="Court desk" value={location} onChange={(e) => setLocation(e.target.value)} /><button className="btn" disabled={location.length < 2} onClick={addLocation}>Add location</button></div>}
          <h3>Payouts</h3>
          <div className="kv"><span>Payout account</span><span>{club.stripeAccountId ? <Pill tone="blue">Connected</Pill> : <Pill tone="warn">Not connected</Pill>}</span></div>
        </section>
      </div>
      {canManage && (
        <section className="card">
          <div className="card-head"><h2>Activity log</h2><span className="muted small">Includes anything Armerd staff changed, with their reason</span></div>
          {!activity.data ? <Loading /> : activity.data.map((a) => (
            <div key={a.id} className="kv small" style={{ padding: '8px 18px' }}>
              <span>{titleCase(a.action.replace('.', ' '))}{a.target ? ' · ' + a.target : ''}{a.reason ? ` · reason: ${a.reason}` : ''}</span>
              <span className="muted">{a.actorKind === 'ADMIN' ? 'Armerd · ' : ''}{a.actor?.name || 'System'} · {when(a.createdAt)}</span>
            </div>
          ))}
        </section>
      )}
      {toast}
    </>
  );
}
