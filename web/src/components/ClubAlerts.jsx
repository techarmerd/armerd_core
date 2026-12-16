import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { cachedGet, peekCachedGet, post } from '../api.js';
import { when } from '../format.js';

const SOUND_KEY = 'armerd_alert_sound';
const soundOn = () => { try { return localStorage.getItem(SOUND_KEY) !== 'off'; } catch { return true; } };

// A short two-note chime, made in the browser (no audio file). Browsers only allow sound after the person
// has interacted with the page once, so a failure here is silent by design.
function chime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    [[880, 0], [1175, 0.16]].forEach(([freq, at]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = freq; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.32);
      o.connect(g); g.connect(ctx.destination);
      o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.35);
    });
    setTimeout(() => ctx.close(), 900);
  } catch { /* no audio available */ }
}

// Polls the club's alerts every 30 seconds. `newOrders` drives the badge on the Orders link; a rise in unread
// alerts plays the chime if the person hasn't switched sound off.
export function useClubAlerts(clubId) {
  const alertsPath = `/clubs/${clubId}/alerts?limit=10`;
  const [data, setData] = useState(() => peekCachedGet(alertsPath) || { unread: 0, newOrders: 0, items: [] });
  const last = useRef(peekCachedGet(alertsPath)?.unread ?? null);
  const load = useCallback(async (force = true) => {
    try {
      const d = await cachedGet(alertsPath, { force, freshMs: 10000 });
      if (last.current != null && d.unread > last.current && soundOn()) chime();
      last.current = d.unread;
      setData(d);
    } catch { /* offline or signed out: keep what we have */ }
  }, [alertsPath]);
  useEffect(() => { load(false); const t = setInterval(() => load(true), 30000); return () => clearInterval(t); }, [load]);
  return { ...data, reload: () => load(true) };
}

export function ClubBell({ clubId, alerts }) {
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(soundOn());
  const ref = useRef(null);
  const nav = useNavigate();
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const readAll = async () => { await post(`/clubs/${clubId}/alerts/read`, { all: true }); alerts.reload(); };
  const openItem = async (a) => {
    setOpen(false);
    if (!a.readAt) { await post(`/clubs/${clubId}/alerts/read`, { ids: [a.id] }); alerts.reload(); }
    if (a.link) nav(a.link);
  };
  const toggleSound = () => { const next = !sound; setSound(next); try { localStorage.setItem(SOUND_KEY, next ? 'on' : 'off'); } catch { /* ignore */ } if (next) chime(); };
  return (
    <div className="bell club-bell" ref={ref}>
      <button type="button" className="club-bell-btn" aria-label={`Alerts${alerts.unread ? `, ${alerts.unread} unread` : ''}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v3.5L4.5 16h15L18 12.5V9a6 6 0 0 0-6-6Zm-2 15a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span>Alerts</span>
        {alerts.unread > 0 && <span className="bell-badge static">{alerts.unread > 9 ? '9+' : alerts.unread}</span>}
      </button>
      {open && (
        <div className="bell-panel club-bell-panel" role="dialog" aria-label="Alerts">
          <div className="spread" style={{ padding: '12px 14px', borderBottom: '1px solid var(--line)' }}>
            <strong>Alerts</strong>
            <span className="row" style={{ gap: 12 }}>
              <button type="button" className="linkbtn small" onClick={toggleSound}>{sound ? '🔔 Sound on' : '🔕 Sound off'}</button>
              {alerts.unread > 0 && <button type="button" className="linkbtn small" onClick={readAll}>Mark all read</button>}
            </span>
          </div>
          {alerts.items.length === 0 && <div className="empty" style={{ padding: 24 }}>Nothing needs you right now.</div>}
          {alerts.items.map((a) => (
            <button type="button" key={a.id} className={'bell-item' + (a.readAt ? '' : ' unread')} onClick={() => openItem(a)}>
              <strong>{a.title}</strong>
              {a.body && <span className="small muted">{a.body}</span>}
              <span className="small muted">{when(a.createdAt)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
