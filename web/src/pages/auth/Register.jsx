import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth.jsx';
import { Field, ErrorBox, useAction } from '../../components/ui.jsx';
import { AuthSide, PasswordField } from './Login.jsx';

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const forClub = params.get('club') === '1';
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const { busy, error, run } = useAction();
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const rawNext = params.get('next');
  const next = rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/store';

  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      await register(form);
      nav(forClub ? '/start' : next, { replace: true });
    });
  };

  return (
    <div className="auth">
      <AuthSide mode={forClub ? 'club' : 'player'} />
      <div className="auth-main">
      <div className="auth-top"><Link to="/store" className="small">← Back to the shop</Link></div>
      <form className="auth-form" onSubmit={submit}>
        <div className="stack" style={{ gap: 4 }}>
          <h1>{forClub ? 'Set up your pro shop' : 'Create your account'}</h1>
          <span className="muted">{forClub ? 'Start with your own login. Next you’ll add the club.' : 'One account works at every Armerd club.'}</span>
        </div>
        <ErrorBox error={error} />
        <Field label="Your name"><input required autoComplete="name" value={form.name} onChange={set('name')} /></Field>
        <Field label="Email"><input type="email" required autoComplete="email" value={form.email} onChange={set('email')} /></Field>
        <Field label="Mobile (for pickup and stringing texts)"><input type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} /></Field>
        <PasswordField hint="At least 8 characters" minLength={8} autoComplete="new-password" value={form.password} onChange={set('password')} />
        <button className="btn primary big" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        <span className="small">Already have an account? <Link to={forClub ? '/login/club' : '/login'}>Sign in</Link></span>
        <span className="small muted">{forClub ? <>Just want to shop? <Link to="/register">Create a player account</Link></> : <>Run a club? <Link to="/register?club=1">Set up your pro shop</Link></>}</span>
      </form>
      </div>
    </div>
  );
}
