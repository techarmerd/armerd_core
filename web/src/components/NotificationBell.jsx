import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api, post } from '../api.js';
import { when } from '../format.js';

// The bell in the shop header: unread count and the latest notifications. Refreshes every minute and on navigation.
export default function NotificationBell() {
  const [data, setData] = useState({ unread: 0, items: [] });
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const loc = useLocation();
  const nav = useNavigate();

  const load = useCallback(async () => {
    try { setData(await api('/me/notifications?limit=8')); } catch { /* signed out or offline: keep what we have */ }
  }, []);
  useEffect(() => { load(); }, [load, loc.pathname]);
  useEffect(() => { const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const markAll = async () => { await post('/me/notifications/read', { all: true }); load(); };
  const openItem = async (n) => {
    setOpen(false);
    if (!n.readAt) { await post('/me/notifications/read', { ids: [n.id] }); load(); }
    if (n.link) nav(n.link);
  };

  return (
    <div className="bell" ref={ref}>
      <button type="button" className="bell-btn" aria-label={`Notifications${data.unread ? `, ${data.unread} unread` : ''}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v3.5L4.5 16h15L18 12.5V9a6 6 0 0 0-6-6Zm-2 15a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        {data.unread > 0 && <span className="bell-badge">{data.unread > 9 ? '9+' : data.unread}</span>}
      </button>
      {open && (
        <div className="bell-panel" role="dialog" aria-label="Notifications">
          <div className="spread" style={{ padding: '12px 14px', borderBottom: '1px solid var(--line)' }}>
            <strong>Notifications</strong>
            {data.unread > 0 && <button type="button" className="linkbtn small" onClick={markAll}>Mark all read</button>}
          </div>
          {data.items.length === 0 && <div className="empty" style={{ padding: 24 }}>Nothing yet. Order updates show up here.</div>}
          {data.items.map((n) => (
            <button type="button" key={n.id} className={'bell-item' + (n.readAt ? '' : ' unread')} onClick={() => openItem(n)}>
              <strong>{n.title}</strong>
              {n.body && <span className="small muted">{n.body}</span>}
              <span className="small muted">{when(n.createdAt)}</span>
            </button>
          ))}
          <Link to="/me/notifications" className="bell-all" onClick={() => setOpen(false)}>See all notifications</Link>
        </div>
      )}
    </div>
  );
}
