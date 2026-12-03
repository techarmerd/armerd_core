import { Link } from 'react-router-dom';
import { Mark } from '../../components/Logo.jsx';
import { HeroArt } from '../../components/Gear.jsx';
import { WaitlistForm } from './ComingSoon.jsx';

const FEATURES = [
  ['Point of sale', 'Ring up sales at the counter, split card and cash, hold a sale, print a receipt, refund and cash up at the end of the day.'],
  ['Inventory without typing', 'Pick items from the Armerd catalogue of 590 racquets, shoes, balls and apparel, add your price and stock. No spreadsheets to start.'],
  ['Members and billing', 'Keep member accounts, charge to an account, send monthly statements and see who owes what.'],
  ['Stringing jobs', 'Take a racquet, string and tension, track it through the workshop and see a player’s previous setup in one tap.'],
  ['Purchasing', 'Reorder from your suppliers with purchase orders and receive stock against them.'],
  ['Reports', 'Sales by day, product and payment type, margin, and a daily cash-up that matches your till.']
];

const STEPS = [
  ['Sign up', 'Create your club login. It’s free.'],
  ['Set up', 'Add your details, your team and your stock from the catalogue or a spreadsheet.'],
  ['Run your shop', 'Use it at the counter from day one. We review your setup and make you live.'],
  ['Sell to players later', 'When the Armerd marketplace opens, your stock goes in front of players nearby with no extra work.']
];

// The public home page while the marketplace is closed: pitched at clubs.
export default function ClubsLanding() {
  return (
    <div className="cl-page">
      <header className="cl-top"><Link to="/" className="brand"><Mark className="mark" />armerd</Link><span className="row" style={{ gap: 14 }}><Link to="/login/club" className="small">Club sign in</Link><Link to="/register?club=1" className="btn primary small">Set up your club</Link></span></header>

      <section className="cl-hero cl-hero-art">
        <HeroArt />
        <div className="stack" style={{ gap: 16, position: 'relative', zIndex: 1 }}>
          <span className="eyebrow">Free pro-shop software</span>
          <h1>Run your club’s pro shop properly. Free.</h1>
          <p className="muted" style={{ maxWidth: 560 }}>Point of sale, stock, members, stringing and reports for racquet and court clubs. Use it at your counter today. When the Armerd marketplace opens, your stock is listed for players nearby too.</p>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}><Link to="/register?club=1" className="btn primary big">Set up your club</Link><Link to="/login/club" className="btn big">Club sign in</Link></div>
        </div>
      </section>

      <section className="cl-section">
        <h2>Everything the counter needs</h2>
        <div className="cl-grid">{FEATURES.map(([t, d]) => <div key={t} className="card pad stack" style={{ gap: 6 }}><strong>{t}</strong><span className="muted small">{d}</span></div>)}</div>
      </section>

      <section className="cl-section">
        <h2>How it works</h2>
        <ol className="cl-steps">{STEPS.map(([t, d], i) => <li key={t}><span className="stop-n">{i + 1}</span><span className="stack" style={{ gap: 2 }}><strong>{t}</strong><span className="muted small">{d}</span></span></li>)}</ol>
      </section>

      <section className="cl-section card pad stack" style={{ gap: 12 }}>
        <h2>Players: the marketplace opens soon</h2>
        <span className="muted">Order from clubs near you for same-day delivery or free pickup. Leave your email and we’ll tell you when it opens.</span>
        <WaitlistForm />
      </section>

      <footer className="cl-foot small muted">© {new Date().getFullYear()} Armerd · <Link to="/login/admin">Armerd team</Link> · <Link to="/login/rider">Delivery partners</Link></footer>
    </div>
  );
}
