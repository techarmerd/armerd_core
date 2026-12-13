import { useState } from 'react';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useMarketplace } from '../../marketplace.jsx';
import { useApi, Loading, ErrorBox, Pill, Empty, useAction, useToast, Field } from '../../components/ui.jsx';
import UpiQrField from '../../components/UpiQrField.jsx';
import { SPORTS, toCents, when, titleCase, currencySymbol } from '../../format.js';

export default function Team() {
  const { club, reloadClub } = useClub();
  const { modules: mods = {} } = useMarketplace();
  const locationsOn = !!mods.locations;
  const capi = useClubApi();
  const canManage = club.role === 'OWNER'; // this page is admin-only (see OwnerOnly in App.jsx)
  const venues = useApi(canManage ? `/clubs/${club.id}/venues` : null);
  const activity = useApi(canManage ? `/clubs/${club.id}/activity` : null);
  const [venueForm, setVenueForm] = useState({ name: '', location: '', email: '' });
  const [openVenues, setOpenVenues] = useState({});
  const [hiddenPw, setHiddenPw] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: '', location: '' });
  const [settingsTarget, setSettingsTarget] = useState('');
  const buildSettings = (targetId, list = venues.data || []) => {
    const v = targetId ? list.find((x) => x.id === targetId) : null;
    if (v) {
      return {
        name: v.name,
        location: v.location || '',
        city: v.city || '',
        sports: v.sports?.length ? v.sports : club.sports,
        tax: ((v.taxRateBps ?? club.taxRateBps) / 100).toFixed(2),
        returnWindowDays: v.returnWindowDays ?? club.returnWindowDays,
        ship: (((v.shipFeeCents ?? club.shipFeeCents) || 0) / 100).toFixed(2),
        addressLine: v.addressLine || '',
        postcode: v.postcode || '',
        lat: v.lat ?? null,
        lng: v.lng ?? null,
        phone: v.phone || '',
        hours: v.hours || ''
      };
    }
    return {
      name: club.name, location: '', city: club.city || '', sports: club.sports,
      tax: (club.taxRateBps / 100).toFixed(2), returnWindowDays: club.returnWindowDays, ship: (club.shipFeeCents / 100).toFixed(2),
      addressLine: club.addressLine || '', postcode: club.postcode || '', lat: club.lat ?? null, lng: club.lng ?? null, phone: club.phone || '', hours: club.hours || ''
    };
  };
  const [settings, setSettings] = useState(() => buildSettings('', []));
  const [location, setLocation] = useState('');
  const act = useAction();
  const [toast, showToast] = useToast();

  const copyText = async (label, value) => {
    if (!value) return;
    try {
      await navigator.clipboard?.writeText(value);
      showToast(`${label} copied`);
    } catch {
      showToast('Copy failed — copy manually from the box');
    }
  };

  const toggleVenue = (id) => setOpenVenues((prev) => ({ ...prev, [id]: !prev[id] }));

  const addVenue = (e) => {
    e?.preventDefault();
    act.run(async () => {
      await capi.post('/venues', venueForm);
      setVenueForm({ name: '', location: '', email: '' });
      showToast('Venue added');
      await Promise.all([venues.reload(), reloadClub()]);
    });
  };

  const startEdit = (v) => {
    setOpenVenues((prev) => ({ ...prev, [v.id]: true }));
    setEditingId(v.id);
    setEditForm({ name: v.name, location: v.location });
  };

  const saveEdit = (venueId) => act.run(async () => {
    await capi.patch(`/venues/${venueId}`, editForm);
    setEditingId(null);
    showToast('Venue updated');
    await Promise.all([venues.reload(), reloadClub()]);
  });

  const regeneratePassword = (v) => act.run(async () => {
    if (!window.confirm(`Generate a new login password for ${v.name}? Any active staff sessions for this venue will be signed out.`)) return;
    await capi.post(`/venues/${v.id}/regenerate-password`, {});
    setOpenVenues((prev) => ({ ...prev, [v.id]: true }));
    setHiddenPw((prev) => ({ ...prev, [v.id]: false }));
    showToast('New password generated');
    await venues.reload();
  });

  const removeVenue = (v) => act.run(async () => {
    if (!window.confirm(`Remove ${v.name} (${v.loginEmail})? Staff using these credentials will no longer be able to sign in.`)) return;
    await capi.del(`/venues/${v.id}`);
    if (settingsTarget === v.id) {
      setSettingsTarget('');
      setSettings(buildSettings('', venueList.filter((x) => x.id !== v.id)));
    }
    showToast('Venue removed');
    await Promise.all([venues.reload(), reloadClub()]);
  });
  const selectSettingsTarget = (nextId) => {
    setSettingsTarget(nextId);
    setSettings(buildSettings(nextId));
  };
  const selectedVenue = settingsTarget ? (venues.data || []).find((v) => v.id === settingsTarget) || null : null;
  const saveSettings = () => act.run(async () => {
    const baseRef = selectedVenue || club;
    const payload = {
      name: settings.name,
      ...(selectedVenue && settings.location.trim().length >= 2 && { location: settings.location.trim() }),
      city: settings.city.trim() || null,
      sports: settings.sports,
      ...(settings.postcode.trim() && settings.postcode.trim() !== (baseRef.postcode || '') && { postcode: settings.postcode.trim() }),
      ...(settings.lat != null && (settings.lat !== baseRef.lat || settings.lng !== baseRef.lng) && { lat: settings.lat, lng: settings.lng }),
      addressLine: settings.addressLine.trim() || null, phone: settings.phone.trim() || null, hours: settings.hours.trim() || null,
      taxRateBps: Math.round(Number(settings.tax) * 100), returnWindowDays: Number(settings.returnWindowDays), shipFeeCents: toCents(settings.ship)
    };
    if (selectedVenue) {
      const updated = await capi.patch(`/venues/${selectedVenue.id}/settings`, payload);
      showToast('Venue settings saved');
      await Promise.all([venues.reload(), reloadClub()]);
      setSettings(buildSettings(updated.id, [updated]));
    } else {
      await capi.patch('/settings', payload);
      showToast('Settings saved'); reloadClub();
    }
  });
  const addLocation = () => act.run(async () => {
    const names = location.split(',').map((s) => s.trim()).filter(Boolean);
    if (!names.length) return;
    await capi.post('/locations', names.length > 1 ? { names } : { name: names[0] });
    setLocation('');
    showToast(names.length > 1 ? 'Locations added' : 'Location added');
    reloadClub();
  });
  const setDefaultLocation = (id) => act.run(async () => {
    await capi.patch(`/locations/${id}/default`, {});
    showToast('Default location updated');
    reloadClub();
  });
  const removeLocation = (l) => act.run(async () => {
    await capi.del(`/locations/${l.id}`);
    showToast('Location removed');
    reloadClub();
  });
  const uploadUpiQr = (dataUrl) => act.run(async () => {
    if (selectedVenue) {
      await capi.post(`/venues/${selectedVenue.id}/upi-qr`, { dataUrl });
      showToast('Venue UPI scanner saved');
      await venues.reload();
    } else {
      await capi.post('/upi-qr', { dataUrl });
      showToast('UPI scanner saved');
      reloadClub();
    }
  });
  const removeUpiQr = () => act.run(async () => {
    if (selectedVenue) {
      await capi.del(`/venues/${selectedVenue.id}/upi-qr`);
      showToast('Venue UPI scanner removed');
      await venues.reload();
    } else {
      await capi.del('/upi-qr');
      showToast('UPI scanner removed');
      reloadClub();
    }
  });
  const toggleSport = (s) => setSettings((x) => ({ ...x, sports: x.sports.includes(s) ? x.sports.filter((y) => y !== s) : [...x.sports, s] }));

  const venueList = venues.data || [];

  return (
    <>
      <div className="page-head"><div><div className="sub">Venues, store rules and a log of every change</div><h1>Team &amp; settings</h1></div></div>
      <ErrorBox error={act.error || venues.error} />
      <section className="card pad stack">
        <h2>Club owner &amp; venue access</h2>
        <div className="grid g2" style={{ gap: 16 }}>
          <div className="stack" style={{ gap: 4 }}><strong>Club admin (owner)</strong><span className="muted small">Everything: monitor all venues, add and manage venues with login credentials, store settings, payouts, purchasing, inventory costs and reports.</span></div>
          <div className="stack" style={{ gap: 4 }}><strong>Venue staff (front desk)</strong><span className="muted small">Signs in at Club sign in (/login/club) using generated venue credentials. Handles day-to-day counter work: POS, orders, stringing, returns, stock and members.</span></div>
        </div>
      </section>
      <div className="split">
        <div className="stack" style={{ gap: 16 }}>
          <section className="card">
            <div className="card-head">
              <h2>Add venues</h2>
              <span className="muted small">Create credentials for each venue</span>
            </div>
            {canManage && (
              <form className="stack" style={{ padding: 16 }} onSubmit={addVenue}>
                <Field label="Venue name">
                  <input
                    required
                    placeholder="e.g. Indiranagar Court 1"
                    value={venueForm.name}
                    onChange={(e) => setVenueForm({ ...venueForm, name: e.target.value })}
                  />
                </Field>
                <Field label="Location">
                  <input
                    required
                    placeholder="e.g. 100ft Road, Indiranagar, Bengaluru"
                    value={venueForm.location}
                    onChange={(e) => setVenueForm({ ...venueForm, location: e.target.value })}
                  />
                </Field>
                <Field label="Staff login email" hint="A random staff password will be generated automatically for this venue.">
                  <input
                    type="email"
                    required
                    placeholder="e.g. court1@yourclub.com"
                    value={venueForm.email}
                    onChange={(e) => setVenueForm({ ...venueForm, email: e.target.value })}
                  />
                </Field>
                <button
                  type="submit"
                  className="btn primary"
                  style={{ alignSelf: 'flex-start' }}
                  disabled={act.busy || venueForm.name.trim().length < 2 || venueForm.location.trim().length < 2 || !venueForm.email.includes('@')}
                >
                  {act.busy ? 'Creating…' : 'Add venue'}
                </button>
              </form>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Venue details</h2>
              <Pill>{venueList.length} {venueList.length === 1 ? 'venue' : 'venues'}</Pill>
            </div>
            {!venues.data ? <Loading /> : venueList.length === 0 ? (
              <Empty>No venues added yet. Add a venue above to generate staff login credentials.</Empty>
            ) : venueList.map((v) => {
              const isOpen = !!openVenues[v.id];
              const isPwHidden = !!hiddenPw[v.id];
              return (
                <div key={v.id} className={'acc-item' + (isOpen ? ' open' : '')}>
                  <button
                    type="button"
                    className="acc-trigger"
                    aria-expanded={isOpen}
                    onClick={() => toggleVenue(v.id)}
                  >
                    <span className="row" style={{ gap: 10 }}>
                      <svg className="acc-chevron" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                      <span className="stack" style={{ gap: 2 }}>
                        <strong>{v.name}</strong>
                        <span className="muted small">{v.location}</span>
                      </span>
                    </span>
                    <Pill tone="blue">Front desk</Pill>
                  </button>
                  {isOpen && (
                    <div className="acc-panel">
                      {editingId === v.id ? (
                        <div className="stack" style={{ gap: 10 }}>
                          <div className="grid g2" style={{ gap: 10 }}>
                            <Field label="Venue name">
                              <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
                            </Field>
                            <Field label="Location">
                              <input value={editForm.location} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} />
                            </Field>
                          </div>
                          <div className="row" style={{ gap: 8 }}>
                            <button type="button" className="btn small primary" disabled={act.busy || editForm.name.trim().length < 2 || editForm.location.trim().length < 2} onClick={() => saveEdit(v.id)}>Save</button>
                            <button type="button" className="btn small" disabled={act.busy} onClick={() => setEditingId(null)}>Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="cred-box">
                            <div className="spread small">
                              <span className="muted">Sign in at <span className="mono">/login/club</span></span>
                              <span className="muted">{when(v.createdAt)}</span>
                            </div>
                            <div className="spread" style={{ gap: 8 }}>
                              <span className="small"><strong>Email:</strong> <span className="mono">{v.loginEmail}</span></span>
                              <button type="button" className="btn small" onClick={() => copyText('Email', v.loginEmail)}>Copy email</button>
                            </div>
                            <div className="spread" style={{ gap: 8 }}>
                              <span className="small">
                                <strong>Password:</strong>{' '}
                                <span className="mono">{isPwHidden ? '••••••••••' : (v.password || 'Unavailable')}</span>
                              </span>
                              <span className="row" style={{ gap: 6 }}>
                                <button
                                  type="button"
                                  className="btn small"
                                  onClick={() => setHiddenPw((prev) => ({ ...prev, [v.id]: !prev[v.id] }))}
                                >
                                  {isPwHidden ? 'Show' : 'Hide'}
                                </button>
                                {v.password && (
                                  <button type="button" className="btn small" onClick={() => copyText('Password', v.password)}>Copy</button>
                                )}
                              </span>
                            </div>
                          </div>
                          {canManage && (
                            <div className="row" style={{ gap: 8 }}>
                              <button type="button" className="btn small" disabled={act.busy} onClick={() => startEdit(v)}>Edit</button>
                              <button type="button" className="btn small" disabled={act.busy} onClick={() => regeneratePassword(v)}>Reset password</button>
                              <button type="button" className="btn small danger" disabled={act.busy} onClick={() => removeVenue(v)}>Remove</button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>
        <section className="card pad stack">
          <div className="spread" style={{ flexWrap: 'wrap', gap: 10 }}>
            <h2>Store settings</h2>
            {venueList.length > 0 && (
              <select
                aria-label="Select store or venue to configure"
                style={{ minHeight: 38, padding: '6px 12px', borderRadius: 10, border: '1px solid #d5d1c6', background: '#fff' }}
                value={settingsTarget}
                onChange={(e) => selectSettingsTarget(e.target.value)}
              >
                <option value="">Main club · {club.name}</option>
                {venueList.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.location}</option>)}
              </select>
            )}
          </div>
          {selectedVenue && (
            <div className="banner info">
              Editing details and specifications for <strong>{selectedVenue.name}</strong>. Saved details appear in this venue’s staff account.
            </div>
          )}
          <div className="grid g2" style={{ gap: 12 }}>
            <Field label={selectedVenue ? 'Venue name' : 'Club name'}><input value={settings.name} onChange={(e) => setSettings({ ...settings, name: e.target.value })} /></Field>
            {selectedVenue && <Field label="Location"><input value={settings.location} onChange={(e) => setSettings({ ...settings, location: e.target.value })} /></Field>}
            <Field label="City"><input value={settings.city} onChange={(e) => setSettings({ ...settings, city: e.target.value })} /></Field>
            <Field label="Sales tax %"><input inputMode="decimal" value={settings.tax} onChange={(e) => setSettings({ ...settings, tax: e.target.value })} /></Field>
            <Field label="Return window (days)"><input type="number" min="0" value={settings.returnWindowDays} onChange={(e) => setSettings({ ...settings, returnWindowDays: e.target.value })} /></Field>
            <Field label={`Flat shipping fee (${currencySymbol(club.currency)})`}><input inputMode="decimal" value={settings.ship} onChange={(e) => setSettings({ ...settings, ship: e.target.value })} /></Field>
            <div className="stack" style={{ gap: 6 }}>
              <span className="small">{settings.lat != null ? <>Location set: <span className="mono">{settings.lat.toFixed(5)}, {settings.lng.toFixed(5)}</span> · <a href={`https://www.google.com/maps?q=${settings.lat},${settings.lng}`} target="_blank" rel="noreferrer">check on the map</a></> : <strong>Location not set yet.</strong>}</span>
              <button type="button" className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => { if (!navigator.geolocation) { alert('This device can’t share its location.'); return; } navigator.geolocation.getCurrentPosition((p) => setSettings((x) => ({ ...x, lat: p.coords.latitude, lng: p.coords.longitude })), () => alert('Location is blocked. Allow it for this site and try again.'), { enableHighAccuracy: true, timeout: 15000 }); }}>Use this device’s location</button>
              <span className="small muted">Do this on a phone or tablet while you’re at the {selectedVenue ? 'venue' : 'club'}, then Save.</span>
            </div>
            <Field label="Street address" hint="Players see this when they collect an order"><input value={settings.addressLine} onChange={(e) => setSettings({ ...settings, addressLine: e.target.value })} /></Field>
            <Field label="Shop phone"><input type="tel" value={settings.phone} onChange={(e) => setSettings({ ...settings, phone: e.target.value })} /></Field>
            <Field label="Opening hours" hint="One line per day range, e.g. Mon–Fri 9:00–20:00"><textarea rows={3} value={settings.hours} onChange={(e) => setSettings({ ...settings, hours: e.target.value })} /></Field>
          </div>
          <div className="field">Sports<div className="chips">{SPORTS.map((s) => <button key={s} type="button" className={'chip ' + (settings.sports.includes(s) ? 'on' : '')} aria-pressed={settings.sports.includes(s)} onClick={() => toggleSport(s)}>{s}</button>)}</div></div>
          <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={!canManage || act.busy} onClick={saveSettings}>{selectedVenue ? 'Save venue settings' : 'Save settings'}</button>
          <UpiQrField
            url={selectedVenue ? selectedVenue.upiQrUrl : club.upiQrUrl}
            canEdit={canManage}
            busy={act.busy}
            onUpload={uploadUpiQr}
            onRemove={removeUpiQr}
          />
          {!selectedVenue && locationsOn && (
            <>
              <h3>Stock locations</h3>
              {club.locations.map((l) => (
                <div key={l.id} className="kv">
                  <span>{l.name}</span>
                  <span className="row" style={{ gap: 8 }}>
                    {l.isDefault
                      ? <span className="muted small">Default · online orders ship from here</span>
                      : canManage && (
                        <>
                          <button type="button" className="btn small" disabled={act.busy} onClick={() => setDefaultLocation(l.id)}>Make default</button>
                          <button type="button" className="btn small danger" disabled={act.busy} onClick={() => removeLocation(l)}>Remove</button>
                        </>
                      )}
                  </span>
                </div>
              ))}
              {canManage && (
                <div className="row">
                  <input
                    className="input"
                    style={{ width: 280 }}
                    aria-label="New location name"
                    placeholder="e.g. Court 2, Annex store"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && location.trim().length >= 2 && (e.preventDefault(), addLocation())}
                  />
                  <button type="button" className="btn" disabled={act.busy || location.split(',').map((s) => s.trim()).filter(Boolean).every((s) => s.length < 2)} onClick={addLocation}>Add location</button>
                </div>
              )}
            </>
          )}
          {!selectedVenue ? (
            <>
              <h3>Payouts</h3>
              <div className="kv"><span>Payout account</span><span>{club.stripeAccountId ? <Pill tone="blue">Connected</Pill> : <Pill tone="warn">Not connected</Pill>}</span></div>
            </>
          ) : (
            <span className="muted small">Stock locations and Payouts are managed under Main club settings.</span>
          )}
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
