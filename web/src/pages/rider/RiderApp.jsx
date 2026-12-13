import { useEffect, useRef, useState } from 'react';
import { dist } from '../../units.js';
import { Link, NavLink, Outlet, useNavigate, useOutletContext } from 'react-router-dom';
import { useAuth } from '../../auth.jsx';
import { api, post } from '../../api.js';
import { useApi, Loading, ErrorBox, Empty, Pill, Modal, Field, useAction, useToast } from '../../components/ui.jsx';
import { Mark } from '../../components/Logo.jsx';
import { money, when, titleCase } from '../../format.js';

const VEHICLE = { BIKE: 'Bicycle', SCOOTER: 'Scooter', CAR: 'Car' };
const mapsUrl = (s) => (s.lat != null ? `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.address || '')}`);

// The rider's phone-first workspace: a status bar with the online switch, and four tabs.
export function RiderLayout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const { data: me, error, reload, setData } = useApi('/rider/me');
  const [toast, show] = useToast();
  const [gpsError, setGpsError] = useState('');
  const watch = useRef(null);
  const lastSent = useRef(0);

  // While online, keep Armerd told where the rider is (every 30 s at most) so nearby trips come first.
  useEffect(() => {
    if (!me?.online || me.status !== 'ACTIVE' || !navigator.geolocation) return undefined;
    watch.current = navigator.geolocation.watchPosition(
      (p) => {
        setGpsError('');
        if (Date.now() - lastSent.current < 30000) return;
        lastSent.current = Date.now();
        post('/rider/status', { lat: p.coords.latitude, lng: p.coords.longitude }).catch(() => {});
      },
      () => setGpsError('Turn on location so Armerd can offer trips near you.'),
      { enableHighAccuracy: true, maximumAge: 20000, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(watch.current);
  }, [me?.online, me?.status]);

  const setOnline = async (online) => {
    try {
      let pos = {};
      if (online && navigator.geolocation) {
        pos = await new Promise((res) => navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res({}), { timeout: 6000, maximumAge: 60000 }));
      }
      const next = await post('/rider/status', { online, ...pos });
      setData((d) => ({ ...d, ...next }));
    } catch (e) { show(e.message); }
  };

  if (error) return <div className="rider"><ErrorBox error={error} /><Link to="/login/rider">Sign in again</Link></div>;
  if (!me) return <div className="rider"><Loading /></div>;
  const active = me.status === 'ACTIVE';
  return (
    <div className="rider">
      <header className="rider-bar">
        <Link to="/rider" className="brand"><Mark className="mark" />armerd<span className="badge-admin">Rider</span></Link>
        {active && (
          <button className={'rider-switch ' + (me.online ? 'on' : '')} role="switch" aria-checked={!!me.online} onClick={() => setOnline(!me.online)}>
            <span className="knob" />{me.online ? 'Online' : 'Offline'}
          </button>
        )}
      </header>
      <main className="rider-main">
        {me.status === 'PENDING' && <div className="banner info"><strong>Application received.</strong> Armerd is reviewing it. You’ll get a notification as soon as you’re approved and can take trips.</div>}
        {me.status === 'SUSPENDED' && <div className="banner">Your delivery account is suspended. Contact Armerd support.</div>}
        {gpsError && <div className="banner">{gpsError}</div>}
        <Outlet context={{ me, reload, show, active, logout: () => { logout(); nav('/login/rider'); }, user }} />
      </main>
      <nav className="rider-tabs" aria-label="Rider">
        <NavLink to="/rider" end>Jobs</NavLink>
        <NavLink to="/rider/active">Trip{me.activeBatchId ? <span className="dotbadge" /> : null}</NavLink>
        <NavLink to="/rider/earnings">Earnings</NavLink>
        <NavLink to="/rider/profile">Profile</NavLink>
      </nav>
      {toast}
    </div>
  );
}

// ---- Jobs: open trips near the rider --------------------------------------------------------------------
export function RiderJobs() {
  const { me, active, show } = useOutletContext();
  const nav = useNavigate();
  const { data, error, reload } = useApi(active ? '/rider/jobs' : null);
  const act = useAction();
  useEffect(() => { if (!active) return undefined; const t = setInterval(reload, 15000); return () => clearInterval(t); }, [active, reload]);
  if (!active) return <Empty>You can take trips once Armerd approves your application.</Empty>;
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const take = (id) => act.run(async () => { await post(`/rider/batches/${id}/accept`); show('Trip accepted'); nav('/rider/active'); });
  return (
    <>
      <div className="stack" style={{ gap: 2 }}><h1 style={{ fontSize: 24 }}>Trips near you</h1><span className="muted small">{me.online ? 'Updates every few seconds.' : 'Go online to take a trip.'}</span></div>
      {data.hasActive && <Link to="/rider/active" className="banner info">You have a trip in progress. Open it →</Link>}
      <ErrorBox error={act.error} />
      {data.jobs.length === 0 && <Empty>No trips right now. Stay online: new orders appear here as clubs pack them.</Empty>}
      {data.jobs.map((j) => (
        <section key={j.id} className="card pad stack job">
          <div className="spread">
            <strong style={{ fontSize: 22 }}>{money(j.payCents, data.currency)}</strong>
            <span className="row" style={{ gap: 6 }}>
              {j.orders > 1 && <Pill tone="lime">{j.orders} orders · 1 trip</Pill>}
              {j.awayMi != null && <span className="muted small">{dist(j.awayMi, me.country)} away</span>}
            </span>
          </div>
          <span className="small muted">{dist(j.routeMiles, me.country)} · about {j.estMinutes} min · {j.orders} order{j.orders === 1 ? '' : 's'}</span>
          <ol className="route">{j.stops.map((s) => <li key={s.seq} className={s.type === 'PICKUP' ? 'p' : 'd'}><span>{s.type === 'PICKUP' ? 'Pick up' : 'Drop'}</span> {s.label}</li>)}</ol>
          <button className="btn primary big" disabled={act.busy || !me.online} onClick={() => take(j.id)}>{me.online ? 'Accept trip' : 'Go online to accept'}</button>
        </section>
      ))}
    </>
  );
}

// ---- The trip in progress ---------------------------------------------------------------------------------
const FAIL = [['CUSTOMER_UNAVAILABLE', 'Nobody to receive it'], ['WRONG_ADDRESS', 'Address is wrong'], ['REFUSED', 'Player refused it'], ['DAMAGED', 'Parcel damaged'], ['OTHER', 'Something else']];

export function RiderTrip() {
  const { me, active, show } = useOutletContext();
  const { data, error, reload, setData } = useApi(active ? '/rider/active' : null);
  const trip = data?.trip;
  const [fail, setFail] = useState(null);
  const act = useAction();
  useEffect(() => { if (!active) return undefined; const t = setInterval(reload, 20000); return () => clearInterval(t); }, [active, reload]);
  if (!active) return <Empty>Trips appear here once you’re approved.</Empty>;
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  if (!trip) return <Empty>No trip in progress. <Link to="/rider">Find a trip</Link></Empty>;
  const next = trip.stops.find((s) => !s.done);
  const release = () => act.run(async () => { await post(`/rider/batches/${trip.id}/release`); show('Trip handed back'); await reload(); });
  return (
    <>
      <div className="stack" style={{ gap: 2 }}>
        <h1 style={{ fontSize: 24 }}>Your trip</h1>
        <span className="muted small">{trip.stops.filter((s) => s.type === 'DROP').length} drop{trip.stops.filter((s) => s.type === 'DROP').length === 1 ? '' : 's'} · {dist(trip.routeMiles, me.country)} · about {trip.estMinutes} min · you earn {money(trip.payCents, trip.currency)}</span>
      </div>
      {trip.soloMiles > trip.routeMiles && <div className="banner info">Combined trip: {dist(trip.soloMiles - trip.routeMiles, me.country)} shorter than delivering these separately.</div>}
      <ErrorBox error={act.error} />
      {trip.stops.map((s) => <Stop key={s.type + s.deliveryId} s={s} isNext={next === s} onChange={(t) => setData({ trip: t })} onFail={() => setFail(s)} show={show} />)}
      {trip.stops.length === 0 && <Empty>All done. <Link to="/rider">Find another trip</Link></Empty>}
      {trip.status === 'ACCEPTED' && <button className="btn" disabled={act.busy} onClick={release}>Hand this trip back</button>}
      <FailModal stop={fail} onClose={() => setFail(null)} onDone={async () => { setFail(null); show('Reported. Armerd will follow up.'); await reload(); }} />
    </>
  );
}

function Stop({ s, isNext, onChange, onFail, show }) {
  const [code, setCode] = useState('');
  const act = useAction();
  const deliver = () => act.run(async () => {
    const t = await post(`/rider/deliveries/${s.deliveryId}/deliver`, { code });
    setCode(''); show('Delivered ✓'); onChange(t);
  });
  const done = s.done;
  return (
    <section className={'card pad stack stop ' + (isNext ? 'next ' : '') + (done ? 'done' : '')}>
      <div className="spread">
        <span className="row" style={{ gap: 8 }}><span className="stop-n">{s.seq}</span><strong>{s.type === 'PICKUP' ? 'Pick up' : 'Drop off'} · {s.order}</strong></span>
        {done ? <Pill tone="lime">Done</Pill> : isNext ? <Pill tone="warn">Next</Pill> : null}
      </div>
      {s.type === 'PICKUP' ? (
        <>
          <span><strong>{s.club}</strong><br />{s.address}</span>
          <span className="small muted">{s.items} item{s.items === 1 ? '' : 's'}{s.phone ? ' · ' + s.phone : ''}</span>
          {!done && (
            <div className="stack code-card card pad" style={{ gap: 4, alignItems: 'center' }}>
              <span className="small">Show this PIN to the club</span>
              <div className="pickup-code">{s.pickupPin}</div>
              <span className="small muted">They enter it to hand over the order. Don’t share it with anyone else.</span>
            </div>
          )}
        </>
      ) : (
        <>
          <span><strong>{s.name}</strong><br />{s.address}</span>
          {s.phone && <a className="small" href={'tel:' + s.phone}>Call {s.phone}</a>}
          {!done && !s.ready && <span className="small muted">Collect this order from the club first.</span>}
          {!done && s.ready && (
            <div className="stack" style={{ gap: 8 }}>
              <Field label="Delivery code from the player" hint="They’ll see 6 digits on their order page in Armerd.">
                <input className="input pickup-input" inputMode="numeric" autoComplete="off" placeholder="000 000" maxLength={7} value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))} />
              </Field>
              <ErrorBox error={act.error} />
              <div className="row" style={{ gap: 8 }}>
                <button className="btn accent" disabled={act.busy || code.replace(/\D/g, '').length !== 6} onClick={deliver}>{act.busy ? 'Checking…' : 'Confirm delivery'}</button>
                <button className="btn" onClick={onFail}>Couldn’t deliver</button>
              </div>
            </div>
          )}
        </>
      )}
      {!done && <a className="btn" href={mapsUrl(s)} target="_blank" rel="noreferrer">Navigate</a>}
    </section>
  );
}

function FailModal({ stop, onClose, onDone }) {
  const [reason, setReason] = useState('CUSTOMER_UNAVAILABLE');
  const [note, setNote] = useState('');
  const act = useAction();
  const go = () => act.run(async () => { await post(`/rider/deliveries/${stop.deliveryId}/fail`, { reason, note: note || undefined }); setNote(''); await onDone(); });
  return (
    <Modal open={!!stop} onClose={onClose} title="Couldn’t deliver">
      <div className="stack">
        <span className="small muted">Keep the parcel safe. Armerd support will contact the player and tell you what to do next.</span>
        <div className="chips">{FAIL.map(([k, l]) => <button key={k} type="button" className={'chip ' + (reason === k ? 'on' : '')} onClick={() => setReason(k)}>{l}</button>)}</div>
        <Field label={reason === 'OTHER' ? 'What happened?' : 'Note (optional)'}><textarea rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <ErrorBox error={act.error} />
        <button className="btn danger" disabled={act.busy || (reason === 'OTHER' && !note.trim())} onClick={go}>Report it</button>
      </div>
    </Modal>
  );
}

// ---- Earnings -----------------------------------------------------------------------------------------------------
export function RiderEarnings() {
  const { active, me } = useOutletContext();
  const { data: d, error } = useApi(active ? '/rider/earnings' : null);
  if (!active) return <Empty>Earnings appear once you’re approved.</Empty>;
  if (error) return <ErrorBox error={error} />;
  if (!d) return <Loading />;
  const m = (c) => money(c, d.currency);
  return (
    <>
      <h1 style={{ fontSize: 24 }}>Earnings</h1>
      <div className="grid g3">
        {[['Today', d.today], ['Last 7 days', d.week], ['All time', d.all]].map(([l, x]) => (
          <div key={l} className="card kpi"><span className="label">{l}</span><span className="value">{m(x.cents)}</span><span className="note">{x.deliveries} deliver{x.deliveries === 1 ? 'y' : 'ies'} · {x.trips} trip{x.trips === 1 ? '' : 's'}</span></div>
        ))}
      </div>
      <section className="card pad stack">
        <h2>Recent trips</h2>
        {d.recent.length === 0 && <span className="muted">No finished trips yet.</span>}
        {d.recent.map((t) => (
          <div key={t.id} className="kv"><span>{when(t.completedAt)} · {t.orders} order{t.orders === 1 ? '' : 's'} · {dist(t.miles, me.country)}{t.savedMiles > 0 ? ` · saved ${dist(t.savedMiles, me.country)}` : ''}</span><strong>{m(t.payCents)}</strong></div>
        ))}
      </section>
      <span className="small muted">Pay is a base amount per delivery plus a rate per route mile, set for your country.</span>
    </>
  );
}

// ---- Profile ----------------------------------------------------------------------------------------------------------
export function RiderProfile() {
  const { me, reload, show, logout } = useOutletContext();
  const [f, setF] = useState({ name: me.name, phone: me.phone, vehicle: me.vehicle, city: me.city || '' });
  const act = useAction();
  const save = () => act.run(async () => { await api('/rider/me', { method: 'PUT', body: f }); await reload(); show('Saved'); });
  return (
    <>
      <h1 style={{ fontSize: 24 }}>Profile</h1>
      <section className="card pad stack">
        <div className="row" style={{ gap: 8 }}><Pill tone={me.status === 'ACTIVE' ? 'lime' : 'warn'}>{titleCase(me.status)}</Pill><span className="muted small">{me.email} · {me.country}</span></div>
        <Field label="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Mobile"><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="City"><input value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></Field>
        <Field label="Vehicle"><select value={f.vehicle} onChange={(e) => setF({ ...f, vehicle: e.target.value })}>{Object.entries(VEHICLE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <ErrorBox error={act.error} />
        <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={act.busy} onClick={save}>Save</button>
      </section>
      <button className="btn" onClick={logout}>Sign out</button>
    </>
  );
}
