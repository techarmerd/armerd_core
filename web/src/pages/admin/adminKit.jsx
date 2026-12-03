import { useState } from 'react';
import { api, askReason } from '../../api.js';
import { useAction, useToast } from '../../components/ui.jsx';

// Armerd admin writes ask for a reason (kept in the audit log). One hook for all of them:
//   const { act, toast, run } = useAdminAction(reload);
//   run('Pause store', `/admin/clubs/${id}/status`, { status: 'PAUSED' })
export function useAdminAction(onDone) {
  const act = useAction();
  const [toast, showToast] = useToast();
  const run = (label, path, body, { method = 'POST', ask = true, done } = {}) => act.run(async () => {
    const reason = ask ? askReason(label) : undefined;
    if (ask && !reason) return undefined;
    const res = await api(path, { method, body: { ...(body || {}), ...(reason ? { reason } : {}) }, reason });
    showToast(label + ' · done');
    await onDone?.(res);
    await done?.(res);
    return res;
  });
  return { act, toast, run };
}

// "Tabs" row used by Users and Catalogue. tabs = [[key, label, count?]]
export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map(([k, label, count]) => (
        <button key={k} role="tab" aria-selected={value === k} className={'tab ' + (value === k ? 'on' : '')} onClick={() => onChange(k)}>
          {label}{count != null && <span className="count">{count}</span>}
        </button>
      ))}
    </div>
  );
}

// Shows a one-time temporary password after creating or resetting an account.
export function TempPassword({ email, password, onClose }) {
  const [copied, setCopied] = useState(false);
  if (!password) return null;
  return (
    <div className="banner info stack" style={{ gap: 6 }}>
      <strong>Share this once.</strong>
      <span>{email}{' · temporary password '}<span className="mono">{password}</span></span>
      <div className="row"><button className="btn small" onClick={async () => { try { await navigator.clipboard.writeText(password); setCopied(true); } catch { /* clipboard blocked */ } }}>{copied ? 'Copied' : 'Copy password'}</button><button className="linkbtn small" onClick={onClose}>Dismiss</button></div>
    </div>
  );
}

export const COUNTRY_FLAG = { US: '🇺🇸', IN: '🇮🇳', GB: '🇬🇧', AU: '🇦🇺', CA: '🇨🇦' };
