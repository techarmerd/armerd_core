import { useState } from 'react';
import { Link } from 'react-router-dom';
import { post } from '../../api.js';
import { Field, ErrorBox, useAction } from '../../components/ui.jsx';
import { Mark } from '../../components/Logo.jsx';

// Shown to players while the marketplace is closed, with a waiting list.
export function WaitlistForm() {
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [done, setDone] = useState(false);
  const { busy, error, run } = useAction();
  if (done) return <div className="banner info" role="status">You’re on the list. We’ll email you the day the marketplace opens near you.</div>;
  return (
    <form className="stack" style={{ gap: 10, maxWidth: 460 }} onSubmit={(e) => { e.preventDefault(); run(async () => { await post('/store/waitlist', { email, city }); setDone(true); }); }}>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <input className="input" type="email" required aria-label="Email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} style={{ flex: 2, minWidth: 180 }} />
        <input className="input" aria-label="City" placeholder="Your city" value={city} onChange={(e) => setCity(e.target.value)} style={{ flex: 1, minWidth: 110 }} />
        <button className="btn primary" disabled={busy}>{busy ? 'Adding…' : 'Notify me'}</button>
      </div>
      <ErrorBox error={error} />
    </form>
  );
}

export default function ComingSoon() {
  return (
    <div className="cl-page">
      <header className="cl-top"><Link to="/" className="brand"><Mark className="mark" />armerd</Link><Link to="/login/club" className="small">Club sign in</Link></header>
      <section className="cl-hero stack" style={{ gap: 16 }}>
        <span className="eyebrow">For players</span>
        <h1>The Armerd marketplace opens soon.</h1>
        <p className="muted" style={{ maxWidth: 560 }}>We’re setting up pro shops at clubs near you first. When enough clubs are live, you’ll be able to see what’s on their shelves and order for same-day delivery or free pickup. Leave your email and we’ll tell you the day it opens.</p>
        <WaitlistForm />
        <span className="small muted">Run a club? <Link to="/register?club=1">Set up your pro shop</Link>, free.</span>
      </section>
    </div>
  );
}
