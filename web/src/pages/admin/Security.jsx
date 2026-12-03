import { useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Field, Pill, useAction } from '../../components/ui.jsx';

// Two-step sign-in for Armerd admins: an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, 1Password…)
// gives a 6-digit code that changes every 30 seconds. Required for admins in production.
function Codes({ codes, onDone }) {
  const text = 'Armerd admin recovery codes\nEach works once, if you lose your phone.\n\n' + codes.join('\n') + '\n';
  const save = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a'); a.href = url; a.download = 'armerd-recovery-codes.txt'; a.click(); URL.revokeObjectURL(url);
  };
  return (
    <section className="card pad stack" style={{ borderColor: 'var(--accent-edge)', background: '#fbfde9' }}>
      <h2>Save your recovery codes</h2>
      <span className="small">If you lose your phone, each of these signs you in once. <strong>They’re shown only now.</strong> Keep them somewhere safe, like a password manager.</span>
      <div className="grid g2" style={{ gap: 8, maxWidth: 420 }}>{codes.map((c) => <code key={c} className="mono" style={{ padding: '6px 10px', background: '#fff', border: '1px solid var(--line)', borderRadius: 8 }}>{c}</code>)}</div>
      <div className="row" style={{ gap: 8 }}>
        <button className="btn" onClick={() => navigator.clipboard?.writeText(codes.join('\n'))}>Copy</button>
        <button className="btn" onClick={save}>Download</button>
        <button className="btn primary" onClick={onDone}>I’ve saved them</button>
      </div>
    </section>
  );
}

export default function Security() {
  const { refresh, mfa } = useAuth();
  const { data, error, reload } = useApi('/auth/mfa');
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState(null);
  const [off, setOff] = useState({ open: false, password: '', code: '' });
  const act = useAction();
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const done = async () => { setCodes(null); setSetup(null); setCode(''); await refresh(); await reload(); };

  const start = () => act.run(async () => setSetup(await api('/auth/mfa/setup', { method: 'POST' })));
  const enable = () => act.run(async () => { const r = await api('/auth/mfa/enable', { method: 'POST', body: { code } }); setCodes(r.recoveryCodes); });
  const regen = () => { const c = window.prompt('Enter a current code from your authenticator app to make new recovery codes. The old ones will stop working.'); if (c) act.run(async () => setCodes((await api('/auth/mfa/recovery-codes', { method: 'POST', body: { code: c } })).recoveryCodes)); };
  const disable = () => act.run(async () => { await api('/auth/mfa/disable', { method: 'POST', body: { password: off.password, code: off.code } }); setOff({ open: false, password: '', code: '' }); await done(); });

  return (
    <>
      <div className="page-head"><div><div className="sub">Protect your Armerd admin account</div><h1>Security</h1></div></div>
      {data.required && !data.enabled && !codes && <div className="banner">Two-step sign-in is required for Armerd admins. Set it up now to continue.</div>}
      <ErrorBox error={act.error} />
      {codes && <Codes codes={codes} onDone={done} />}
      {!codes && (
        <section className="card pad stack" style={{ maxWidth: 560 }}>
          <div className="spread"><h2>Two-step sign-in</h2><Pill tone={data.enabled ? 'lime' : 'warn'}>{data.enabled ? 'On' : 'Off'}</Pill></div>

          {!data.enabled && !setup && (
            <>
              <span className="muted">After your password, you’ll enter a 6-digit code from an app on your phone. Someone who learns your password still can’t get in.</span>
              <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={act.busy} onClick={start}>Set up two-step sign-in</button>
            </>
          )}

          {!data.enabled && setup && (
            <div className="stack">
              <span><strong>1.</strong> Open your authenticator app and scan this code.</span>
              <img src={setup.qr} alt="QR code to scan with your authenticator app" width="240" height="240" style={{ border: '1px solid var(--line)', borderRadius: 12 }} />
              <span className="small muted">Can’t scan? Enter this key by hand: <code className="mono">{setup.secret.replace(/(.{4})/g, '$1 ').trim()}</code></span>
              <span><strong>2.</strong> Type the 6-digit code the app shows.</span>
              <div className="row" style={{ gap: 8 }}>
                <input className="input pickup-input" style={{ maxWidth: 180 }} inputMode="numeric" autoComplete="one-time-code" placeholder="000 000" maxLength={7} value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))} />
                <button className="btn primary" disabled={act.busy || code.replace(/\D/g, '').length !== 6} onClick={enable}>Turn on</button>
              </div>
            </div>
          )}

          {data.enabled && (
            <>
              <span className="muted">You’ll be asked for a code every time you sign in. You have {data.recoveryCodesLeft} recovery code{data.recoveryCodesLeft === 1 ? '' : 's'} left.</span>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <button className="btn" disabled={act.busy} onClick={regen}>New recovery codes</button>
                <button className="btn danger" onClick={() => setOff({ ...off, open: !off.open })}>{data.required ? 'Switch phone…' : 'Turn off…'}</button>
              </div>
              {off.open && (
                <div className="stack card pad" style={{ background: '#faf9f5' }}>
                  <span className="small muted">{data.required ? 'This turns it off so you can set it up again on a new phone. ' : ''}Enter your password and a current code (or a recovery code).</span>
                  <Field label="Password"><input type="password" autoComplete="current-password" value={off.password} onChange={(e) => setOff({ ...off, password: e.target.value })} /></Field>
                  <Field label="Code"><input value={off.code} autoComplete="one-time-code" onChange={(e) => setOff({ ...off, code: e.target.value })} /></Field>
                  <button className="btn danger" style={{ alignSelf: 'flex-start' }} disabled={act.busy || !off.password || off.code.length < 6} onClick={disable}>Turn off two-step</button>
                </div>
              )}
            </>
          )}
        </section>
      )}
      {mfa?.required && <span className="small muted">Lost your phone and your recovery codes? Another Super admin can reset your two-step sign-in from Users → Armerd team.</span>}
    </>
  );
}
