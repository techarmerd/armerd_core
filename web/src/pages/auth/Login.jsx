import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth, homeFor } from '../../auth.jsx';
import { api, post } from '../../api.js';
import { useMarketplace } from '../../marketplace.jsx';
import { Field, ErrorBox, useAction } from '../../components/ui.jsx';
import { Mark } from '../../components/Logo.jsx';
import { HeroArt } from '../../components/Gear.jsx';

const PLAYER_POINTS = ['Stock from clubs near you across 12 sports', 'Same-day delivery or free pickup', 'Stringing on any racket, tracked to the door'];
const CLUB_POINTS = ['Free inventory, point of sale and member billing', 'Pick items from the Armerd catalogue, add your price and stock', 'Your stock goes live to nearby players the moment it’s in'];
const RIDER_POINTS = ['Pick up orders from clubs and deliver them the same day', 'Nearby orders are combined into one trip, so you earn more per mile', 'Every pickup and drop-off is confirmed with a code'];
const ADMIN_POINTS = ['Platform overview and alerts', 'Clubs, onboarding and payouts', 'Every order, user and audit entry'];

// Left panel shared by the sign-in and sign-up pages. `mode` picks the pitch: player, club or admin.
export function AuthSide({ mode = 'player' }) {
  const [label, points, title] = {
    player: ['For players', PLAYER_POINTS, 'Gear up with what’s on your club’s shelf.'],
    club: ['For clubs', CLUB_POINTS, 'Your club’s pro shop, run properly.'],
    admin: ['Armerd team', ADMIN_POINTS, 'Keep the whole platform running.'],
    rider: ['Delivery partners', RIDER_POINTS, 'Deliver gear. Earn on every trip.']
  }[mode] || [];
  return (
    <div className={'auth-side' + (mode === 'admin' ? ' admin' : '')}>
      <HeroArt />
      <Link to="/store" className="brand"><Mark className="mark" />armerd{mode === 'admin' && <span className="badge-admin">Admin</span>}</Link>
      <div className="stack" style={{ gap: 22, position: 'relative', zIndex: 1 }}>
        <h1>{title}</h1>
        <div className="stack" style={{ gap: 8 }}>
          <span className="eyebrow">{label}</span>
          <ul className="auth-points">{points.map((p) => <li key={p}><span aria-hidden="true">✓</span>{p}</li>)}</ul>
        </div>
      </div>
      <span className="small auth-sports">Badminton · Pickleball · Padel · Basketball · Table Tennis · Squash · Tennis · Cricket · Football · Volleyball · Swimming · Cycling</span>
    </div>
  );
}

// Password input with a show/hide toggle.
export function PasswordField({ label = 'Password', hint, value, onChange, autoComplete, minLength }) {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} hint={hint}>
      <span className="pw">
        <input type={show ? 'text' : 'password'} required minLength={minLength} autoComplete={autoComplete} value={value} onChange={onChange} />
        <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
      </span>
    </Field>
  );
}

// Copy and demo accounts for each of the three sign-in pages.
const PORTALS = {
  player: {
    title: 'Welcome back', sub: 'Sign in to shop, track orders and manage returns.', placeholder: 'you@example.com',
    demos: [['Player', 'anika@player.test', 'Member with orders'], ['Player', 'jordan@player.test', 'Guest with a delivery']]
  },
  club: {
    title: 'Club sign in', sub: 'For club owners and front desk teams.', placeholder: 'you@yourclub.com',
    demos: [['Club admin', 'owner@riverside.test', 'Back office, POS'], ['Front desk', 'manager@riverside.test', 'Counter work']]
  },
  rider: {
    title: 'Delivery partner sign in', sub: 'For Armerd riders. Pick up from clubs, deliver to players.', placeholder: 'you@example.com',
    demos: [['Rider', 'rider.tom@armerd.test', 'London, online'], ['Rider', 'rider.marcus@armerd.test', 'Everett, online'], ['Rider', 'rider.nina@armerd.test', 'Awaiting approval']]
  },
  admin: {
    title: 'Armerd team sign in', sub: 'For Armerd operations, support and finance.', placeholder: 'you@armerd.com',
    demos: [['Armerd admin', 'admin@armerd.com', 'Platform ops']]
  }
};

export default function Login({ portal = 'player' }) {
  const { login, loginMfa } = useAuth();
  const { demoMode } = useMarketplace();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [mfa, setMfa] = useState(null); // { token } while an admin enters the code from their authenticator app
  const [code, setCode] = useState('');
  const { busy, error, run } = useAction();
  const rawNext = params.get('next');
  const next = rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : null;
  const P = PORTALS[portal];

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      if (mfa) await loginMfa(mfa.token, code.trim());
      else {
        const r = await login(form.email, form.password, portal);
        if (r?.mfaRequired) { setMfa({ token: r.mfaToken }); setCode(''); return; }
      }
      const me = await api('/auth/me');
      const nextClubId = next?.match(/^\/club\/([^/?#]+)(?:[/?#]|$)/)?.[1];
      const safeNext = nextClubId && !me.clubs?.some((club) => club.id === nextClubId) ? null : next;
      if (!safeNext && portal === 'club' && !me.clubs?.length && !me.user?.isAdmin && !me.rider) {
        nav('/start', { replace: true });
      } else {
        nav(safeNext || homeFor(me), { replace: true });
      }
    });
  };

  return (
    <div className="auth">
      <AuthSide mode={portal} />
      <div className="auth-main">
        <div className="auth-top"><Link to="/store" className="small">← Back to the shop</Link></div>
        <form className="auth-form" onSubmit={submit}>
          <div className="stack" style={{ gap: 4 }}>
            <h1>{P.title}</h1>
            <span className="muted">{P.sub}</span>
          </div>
          <ErrorBox error={error} />
          {mfa ? (
            <>
              <Field label="Code from your authenticator app" hint="Six digits. Lost your phone? Enter one of your recovery codes instead.">
                <input className="input pickup-input" autoFocus autoComplete="one-time-code" inputMode="text" placeholder="000 000" maxLength={20} value={code} onChange={(e) => setCode(e.target.value)} />
              </Field>
              <button className="btn primary big" disabled={busy || code.replace(/\s/g, '').length < 6}>{busy ? 'Checking…' : 'Continue'}</button>
              <button type="button" className="linkbtn" style={{ alignSelf: 'flex-start' }} onClick={() => { setMfa(null); setCode(''); }}>← Use a different account</button>
            </>
          ) : (
            <>
              <Field label="Email"><input type="email" autoComplete="email" autoFocus required placeholder={P.placeholder} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
              <PasswordField autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <Link to="/forgot-password" className="small muted" style={{ alignSelf: 'flex-end', marginTop: -8 }}>Forgot password?</Link>
              <button className="btn primary big" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
            </>
          )}

          {portal === 'player' && (
            <>
              <div className="auth-or"><span>New to Armerd?</span></div>
              <Link className="auth-choice" to={'/register' + (next ? '?next=' + encodeURIComponent(next) : '')}><strong>Create a player account</strong><span>One account works at every Armerd club</span></Link>
              <span className="small muted">Run a club? Use <Link to="/login/club">Club sign in</Link> at the bottom of the page.</span>
            </>
          )}
          {portal === 'club' && (
            <>
              <div className="auth-or"><span>New club?</span></div>
              <Link className="auth-choice" to="/register?club=1"><strong>Set up your pro shop</strong><span>Free inventory, POS and member billing</span></Link>
              <span className="small muted">Looking to shop? <Link to="/login">Player sign in</Link></span>
            </>
          )}
          {portal === 'rider' && (
            <>
              <div className="auth-or"><span>New rider?</span></div>
              <Link className="auth-choice" to="/rider/apply"><strong>Become a delivery partner</strong><span>Apply in two minutes. Armerd approves new riders.</span></Link>
            </>
          )}
          {portal === 'admin' && <span className="small muted">Armerd team accounts are issued by Armerd. Players sign in from the header of the shop.</span>}

          {demoMode && (
            <details className="auth-demo">
              <summary>Try a demo account</summary>
              <div className="auth-demo-grid">
                {P.demos.map(([name, email, note]) => (
                  <button type="button" key={email} className="auth-choice" onClick={() => setForm({ email, password: 'armerd123' })}><strong>{name}</strong><span>{note}</span></button>
                ))}
              </div>
              <span className="small muted">Fills in the email and password <span className="mono">armerd123</span>. Then press Sign in.</span>
            </details>
          )}
        </form>
      </div>
    </div>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState({ a: '', b: '' });
  const [done, setDone] = useState(false);
  const { busy, error, run } = useAction();

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      if (token) await post('/auth/reset-password', { token, newPassword: pw.a });
      else await post('/auth/forgot-password', { email });
      setDone(true);
    });
  };

  return (
    <div className="auth">
      <AuthSide mode="player" />
      <div className="auth-main">
        <div className="auth-top"><Link to="/login" className="small">← Back to sign in</Link></div>
        <form className="auth-form" onSubmit={submit}>
          <div className="stack" style={{ gap: 4 }}>
            <h1>{token ? 'Set a new password' : 'Reset your password'}</h1>
            <span className="muted">{token ? 'Choose a new password for your Armerd account.' : 'Enter your email address and we’ll send a reset link if an account exists.'}</span>
          </div>
          <ErrorBox error={error} />
          {done ? (
            <div className="stack" style={{ gap: 12 }}>
              <div className="banner info" role="status">
                {token ? 'Your password has been updated. All older sessions were signed out.' : 'If an account matches that email, a password reset link was sent.'}
              </div>
              <Link to="/login" className="btn primary">Go to sign in</Link>
            </div>
          ) : token ? (
            <>
              <PasswordField label="New password" hint="At least 8 characters" minLength={8} autoComplete="new-password" value={pw.a} onChange={(e) => setPw({ ...pw, a: e.target.value })} />
              <PasswordField label="Repeat new password" minLength={8} autoComplete="new-password" value={pw.b} onChange={(e) => setPw({ ...pw, b: e.target.value })} />
              {pw.b && pw.a !== pw.b && <span className="small" style={{ color: 'var(--warn-ink)' }}>Passwords do not match.</span>}
              <button className="btn primary big" disabled={busy || pw.a.length < 8 || pw.a !== pw.b}>{busy ? 'Saving…' : 'Update password'}</button>
            </>
          ) : (
            <>
              <Field label="Email"><input type="email" required autoFocus autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
              <button className="btn primary big" disabled={busy || !email}>{busy ? 'Sending…' : 'Send reset link'}</button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
