import { createContext, useContext, useEffect, useState } from 'react';
import { api } from './api.js';
import { dist, reachText } from './units.js';
import { Modal, Field, ErrorBox } from './components/ui.jsx';

// The player's chosen delivery location: a pincode we resolved to coordinates, or the browser's
// own position. Stored in the browser only, and used to decide which clubs' stock the shop shows.
const LocCtx = createContext(null);
const KEY = 'armerd_location';
export const COUNTRIES = [['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia']];

export function LocationProvider({ children }) {
  const [loc, setLoc] = useState(() => {
    try { const v = JSON.parse(localStorage.getItem(KEY)); return v && Number.isFinite(v.lat) ? v : null; } catch { return null; }
  });
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try { loc ? localStorage.setItem(KEY, JSON.stringify(loc)) : localStorage.removeItem(KEY); } catch { /* storage blocked */ }
  }, [loc]);
  const label = loc ? (loc.postcode ? `${loc.city || ''} ${loc.postcode}`.trim() : 'Near you') : null;
  return (
    <LocCtx.Provider value={{ loc, label, setLoc, openPicker: () => setOpen(true), closePicker: () => setOpen(false) }}>
      {children}
      <LocationPicker open={open} onClose={() => setOpen(false)} />
    </LocCtx.Provider>
  );
}

export const useLocation2 = () => useContext(LocCtx);

// Pincode entry (with country) or "use my current location".
export function PincodeForm({ onDone, compact }) {
  const { setLoc } = useLocation2();
  const [country, setCountry] = useState(() => (/^en-(US|GB|CA|AU)/i.test(navigator.language || '') ? navigator.language.slice(3, 5).toUpperCase() : 'IN'));
  const [postcode, setPostcode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e?.preventDefault();
    if (!postcode.trim()) return;
    setBusy(true); setError('');
    try {
      const r = await api(`/store/locate?country=${country}&postcode=${encodeURIComponent(postcode.trim())}`);
      setLoc({ lat: r.lat, lng: r.lng, city: r.city, postcode: r.postcode, country: r.country });
      onDone?.();
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const detect = () => {
    if (!navigator.geolocation) { setError('Your browser can’t share its location. Enter a pincode instead.'); return; }
    setBusy(true); setError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setBusy(false); onDone?.(); },
      () => { setBusy(false); setError('Location is blocked. Enter your pincode instead.'); },
      { timeout: 8000, maximumAge: 300000 }
    );
  };
  return (
    <form className="stack" style={{ gap: 10 }} onSubmit={submit}>
      <div className="row" style={{ gap: 8, flexWrap: compact ? 'wrap' : 'nowrap' }}>
        <select aria-label="Country" value={country} onChange={(e) => setCountry(e.target.value)} style={{ maxWidth: 150 }}>
          {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
        </select>
        <input className="input" aria-label="Pincode" placeholder={country === 'IN' ? 'Pincode, e.g. 560001' : 'ZIP / postcode'} inputMode="text" value={postcode} onChange={(e) => setPostcode(e.target.value)} style={{ flex: 1, minWidth: 120 }} />
        <button className="btn primary" type="submit" disabled={busy || !postcode.trim()}>{busy ? 'Checking…' : 'Apply'}</button>
      </div>
      <button type="button" className="linkbtn" style={{ alignSelf: 'flex-start' }} onClick={detect} disabled={busy}>◎ Use my current location</button>
      <ErrorBox error={error} />
    </form>
  );
}

function LocationPicker({ open, onClose }) {
  const { loc, setLoc } = useLocation2();
  return (
    <Modal open={open} onClose={onClose} title="Where do you want your gear?">
      <div className="stack" style={{ gap: 14 }}>
        <span className="muted small">We’ll show stock from clubs near you, with same-day delivery or free pickup.</span>
        <PincodeForm onDone={onClose} />
        {loc && <button type="button" className="linkbtn" style={{ alignSelf: 'flex-start' }} onClick={() => { setLoc(null); onClose(); }}>Clear location and show all clubs</button>}
      </div>
    </Modal>
  );
}

// Shown instead of the shop until the player says where they are. Opens the picker once per tab session.
export function LocationGate({ children }) {
  const { openPicker } = useLocation2();
  useEffect(() => {
    try { if (!sessionStorage.getItem('armerd_gate_seen')) { sessionStorage.setItem('armerd_gate_seen', '1'); openPicker(); } } catch { /* storage blocked */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className="card pad stack" style={{ alignItems: 'center', textAlign: 'center', padding: '56px 24px', gap: 12 }}>
      <span style={{ fontSize: 40 }} aria-hidden="true">📍</span>
      <h1 style={{ fontSize: 28 }}>Where should we look for gear?</h1>
      <span className="muted" style={{ maxWidth: 460 }}>{children || 'Armerd shows stock from clubs near you, with same-day delivery or free pickup. Orders can’t cross countries, so we need your pincode or location first.'}</span>
      <button className="btn primary big" onClick={openPicker}>Set my location</button>
    </section>
  );
}

// "Can I order from this club?" in words, from /store/:slug/reach.
export function reachMessage(club, r) {
  if (!r?.located) return null;
  const far = r.distanceMi != null ? dist(r.distanceMi, club.country, 0) : null;
  if (r.inRange === false || (r.inRange === undefined && !r.pickupOk)) return `${club.name} is ${far != null ? 'about ' + far : 'too far'} from you, outside the ${reachText(club.country)} we allow for orders. Choose a club near you.`;
  if (r.status && !r.status.accepting) return r.status.pauseNote || `${club.name} isn’t taking online orders right now. Try again later or choose another club.`;
  if (r.status && !r.status.pickup) return `${club.name} isn’t offering pickup right now.`;
  return null;
}
