import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth.jsx';
import { post, setToken } from '../../api.js';
import { Field, ErrorBox, useAction, useApi } from '../../components/ui.jsx';
import { PasswordField, AuthSide } from '../auth/Login.jsx';
import { COUNTRIES } from '../../location.jsx';

// Delivery partner application. The account works straight away, but taking trips needs Armerd's approval.
export default function RiderApply() {
  const { refresh } = useAuth();
  const nav = useNavigate();
  const { busy, error, run } = useAction();
  const { data: mkts } = useApi('/clubs/markets');
  const countryOptions = mkts?.length ? mkts.map((m) => [m.code, m.name]) : COUNTRIES;
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', vehicle: 'BIKE', country: 'IN', city: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const r = await post('/rider/apply', { ...f, city: f.city || undefined });
      setToken(r.token);
      await refresh();
      nav('/rider', { replace: true });
    });
  };
  return (
    <div className="auth">
      <AuthSide mode="rider" />
      <div className="auth-main">
        <div className="auth-top"><Link to="/store" className="small">← Back to the shop</Link></div>
        <form className="auth-form" onSubmit={submit}>
          <div className="stack" style={{ gap: 4 }}>
            <h1>Become a delivery partner</h1>
            <span className="muted">Pick up packed orders from nearby clubs and bring them to players. We review every application.</span>
          </div>
          <ErrorBox error={error} />
          <Field label="Full name"><input required autoFocus autoComplete="name" value={f.name} onChange={set('name')} /></Field>
          <Field label="Email"><input type="email" required autoComplete="email" value={f.email} onChange={set('email')} /></Field>
          <Field label="Mobile number" hint="Players and clubs may call you about a delivery."><input type="tel" required autoComplete="tel" value={f.phone} onChange={set('phone')} /></Field>
          <div className="grid g3" style={{ gap: 10 }}>
            <Field label="Country"><select value={f.country} onChange={set('country')}>{countryOptions.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Field>
            <Field label="City"><input value={f.city} onChange={set('city')} placeholder="e.g. Bengaluru" /></Field>
            <Field label="Vehicle"><select value={f.vehicle} onChange={set('vehicle')}><option value="BIKE">Bicycle</option><option value="SCOOTER">Scooter / motorbike</option><option value="CAR">Car</option></select></Field>
          </div>
          <PasswordField label="Password" hint="At least 8 characters" minLength={8} autoComplete="new-password" value={f.password} onChange={set('password')} />
          <button className="btn primary big" disabled={busy}>{busy ? 'Sending…' : 'Apply to deliver'}</button>
          <span className="small muted">Already a rider? <Link to="/login/rider">Delivery partner sign in</Link></span>
        </form>
      </div>
    </div>
  );
}
