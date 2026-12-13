import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

// Loads a GET endpoint and exposes reload(). Pass null as path to skip.
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path });
  const load = useCallback(async () => {
    if (!path) return;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await api(path);
      setState({ data, error: null, loading: false });
    } catch (e) {
      setState({ data: null, error: e.message, loading: false });
    }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load, setData: (d) => setState((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}

// Wraps an async action with busy + error state.
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = async (fn) => {
    setBusy(true); setError(null);
    try { return await fn(); } catch (e) { setError(e.message); return undefined; } finally { setBusy(false); }
  };
  return { busy, error, setError, run };
}

let toastTimer;
export function useToast() {
  const [msg, setMsg] = useState(null);
  const show = (m) => { setMsg(m); clearTimeout(toastTimer); toastTimer = setTimeout(() => setMsg(null), 2800); };
  const node = msg ? <div className="toast" role="status">{msg}</div> : null;
  return [node, show];
}

export const Loading = ({ what = 'Loading' }) => <div className="empty">{what}…</div>;
export const ErrorBox = ({ error }) => (error ? <div className="error" role="alert">{error}</div> : null);
export const Empty = ({ children }) => <div className="empty">{children}</div>;

export function LockIcon({ size = 14 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

export function Pill({ tone, children }) {
  return <span className={'pill ' + (tone || '')}>{children}</span>;
}

const STATUS_TONE = {
  NEW: 'blue', PICKING: '', READY: 'lime', SHIPPED: 'blue', COMPLETED: 'dark', CANCELLED: 'warn',
  REQUESTED: 'blue', RECEIVED: 'warn', APPROVED: 'dark', REJECTED: 'warn',
  LIVE: 'blue', REVIEW: 'lime', ONBOARDING: '', PAUSED: 'warn',
  PAID: 'blue', PENDING: 'warn', REFUNDED: '', PARTIALLY_REFUNDED: 'warn', OPEN: 'warn',
  DRAFT: '', SENT: 'blue', CONFIRMED: 'blue'
};
export const StatusPill = ({ status, label }) => <Pill tone={STATUS_TONE[status]}>{label || status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ')}</Pill>;

export function Modal({ open, onClose, title, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="modal" onClose={onClose} aria-label={title}>
      {open && (
        <div className="modal-body">
          <div className="spread"><h2>{title}</h2><button className="btn small" type="button" onClick={onClose}>Close</button></div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function Field({ label, children, hint }) {
  return (
    <label className="field">
      {label}
      {children}
      {hint && <span className="muted small">{hint}</span>}
    </label>
  );
}

export function Kpi({ label, value, note }) {
  return (
    <div className="card kpi">
      <span className="label">{label}</span>
      <span className="value">{value}</span>
      {note && <span className="note">{note}</span>}
    </div>
  );
}

export function Timeline({ steps }) {
  return (
    <div className="timeline">
      {steps.map((s, i) => (
        <div className="tl" key={i}>
          <span className={'dot ' + (s.state || '')} />
          <div className="spread" style={{ flex: 1 }}>
            <span>{s.label}</span>
            <span className="muted small">{s.meta}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// Order progress for both staff and player views, built from the order's flow and events.
export function orderSteps(order) {
  if (order.status === 'CANCELLED') return [{ label: 'Cancelled', state: 'done' }];
  const idx = order.flow.findIndex((f) => f.status === order.status);
  return order.flow.map((f, i) => ({ label: f.label, state: i < idx ? 'done' : i === idx ? (order.status === 'COMPLETED' ? 'done' : 'now') : '' }));
}

// Minimal CSV parser (handles quoted fields and commas inside quotes).
export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  const [head = [], ...body] = rows;
  return { headers: head.map((h) => h.trim()), rows: body };
}
