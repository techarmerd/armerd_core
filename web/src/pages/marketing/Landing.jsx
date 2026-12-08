import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../../components/ui.jsx';
import { Mark } from '../../components/Logo.jsx';
import { money } from '../../format.js';
import './marketing.css';

// Keep in step with PLATFORM_FEE_BPS on the server.
const FEE = '5%';

const LEVELS = [
  { key: 'new', label: 'New to the game', short: 'New', who: 'a new', blurb: 'Forgiving gear that makes the ball easy to hit and is kind on your arm.' },
  { key: 'mid', label: 'Intermediate', short: 'Intermediate', who: 'an intermediate', blurb: 'Gear that balances power and control while your strokes settle.' },
  { key: 'pro', label: 'Advanced or pro', short: 'Advanced', who: 'an advanced', blurb: 'Precise, tunable gear for players who know what they want from every shot.' }
];

// What Armerd suggests per sport and level: [item, spec, why].
const PICKS = {
  Badminton: {
    new: [['Racket', '4U–5U weight, head-light or even balance, flexible shaft', 'Easier clears with less effort'], ['Shuttlecocks', 'Nylon shuttles, medium speed', 'Durable and good value for practice'], ['Shoes', 'Non-marking indoor court shoes', 'Grip and cushioning for quick steps']],
    mid: [['Racket', '4U weight, medium-flex shaft, G5 grip', 'Room to grow into attack or defence'], ['Shuttlecocks', 'Feather shuttles, club grade', 'True flight for proper rallies'], ['Strings', '0.66–0.68 mm at 24–25 lbs', 'A crisper feel with a forgiving sweet spot']],
    pro: [['Racket', '3U/4U HM Graphite, stiff shaft, balanced or head-heavy', 'Built around how you win points'], ['Shuttlecocks', 'Tournament-grade goose feather', 'Consistent speed at match pace'], ['Strings', '0.63–0.65 mm at 26–29 lbs', 'Sharp repulsion and control']]
  },
  Pickleball: {
    new: [['Paddle', 'Wide body, 7.8 oz, 13mm polymer core', 'A forgiving face and easy control'], ['Pickleballs', '40-hole outdoor or 26-hole indoor balls', 'The right bounce where you play'], ['Shoes', 'Court shoes, not runners', 'Lateral support for side-to-side moves']],
    mid: [['Paddle', 'Graphite or carbon fiber face, 14–16mm polymer core', 'More spin and a softer dink'], ['Grips', 'Tacky or hex overgrip', 'Comfort over long sessions'], ['Pickleballs', 'USAP-approved tournament balls', 'Consistent play in league games']],
    pro: [['Paddle', 'Raw T700 carbon fiber, 16mm polymer honeycomb core', 'Maximum dwell time, spin and control'], ['Tuning', 'Protective edge tape & tungsten weight strips', 'A larger sweet spot, tuned to you'], ['Shoes', 'Low-profile court shoes', 'Fast first steps at the kitchen line']]
  },
  Padel: {
    new: [['Racket', 'Round shape, soft EVA core, low balance', 'A large sweet spot for control and arm comfort'], ['Shoes', 'Padel shoes with herringbone/clay sole', 'Grip on sand-filled artificial turf'], ['Padel balls', 'Pressurized tournament balls', 'Consistent bounce as you rally']],
    mid: [['Racket', 'Teardrop shape, medium EVA or HR3 core', 'Balanced power and net control'], ['Grips', 'Sweat-absorbent overgrip or Hesacore', 'Secure hold during quick volleys'], ['Shoes', 'Mondo turf outsole with lateral chassis', 'Support for rapid pivots']],
    pro: [['Racket', 'Diamond shape, 12K/18K carbon face, rough 3D spin surface', 'Explosive smash power and slice bite'], ['Bags', 'Thermal compartment paletero bag', 'Protects carbon frames from heat'], ['Accessories', 'Frame protector tape & ball pressurizer', 'Preserve edge integrity and ball bounce']]
  },
  Basketball: {
    new: [['Basketballs', 'All-surface composite or rubber ball (Size 5/6/7)', 'Durable grip for outdoor and indoor play'], ['Shoes', 'Mid-top court shoes with cushioned EVA', 'Ankle stability for developing footwork'], ['Accessories', 'Crew socks & dual-action pump', 'Court-ready essentials']],
    mid: [['Basketballs', 'Microfiber composite leather with deep channels', 'Consistent release on wood and concrete'], ['Protective gear', 'Compression knee sleeve or ankle brace', 'Confidence through contact'], ['Bags', 'Ball compartment backpack', 'Carry ball and shoes cleanly']],
    pro: [['Basketballs', 'Official FIBA / indoor composite game ball', 'Soft leather tackiness out of the box'], ['Shoes', 'Air Zoom or Nitrogen-infused low-tops', 'Explosive first step and court feel'], ['Protective gear', 'Hex pad sleeves & lace-up brace', 'Pro-grade impact support']]
  },
  'Table Tennis': {
    new: [['Bats & Blades', 'Pre-assembled 5-ply all-round control bat', 'Forgiving dwell time for stroke consistency'], ['Balls', '40+ ABS 2-Star or 3-Star training pack', 'Consistent true bounce'], ['Bags & Cases', 'Single padded bat wallet', 'Protects rubbers from dust']],
    mid: [['Bats & Blades', '7-ply or offensive all-wood blade (Flared)', 'Crisper loop speed without losing feel'], ['Rubbers', '2.0 mm medium-sponge inverted rubber', 'Higher spin potential on topspins'], ['Grips & Glue', 'VOC-free water glue & rubber film', 'Easy sheet maintenance']],
    pro: [['Bats & Blades', '5+2 Arylate-Carbon blade (Timo Boll ALC / Viscaria)', 'Precision power with sharp feedback'], ['Rubbers', 'Tenergy / Dignics 2.1 mm max sponge', 'Maximum spin and counter-loop power'], ['Shoes', 'Low-profile gum rubber shoes', 'Lightning lateral recovery']]
  }
};
const SPORTS = Object.keys(PICKS);

const FAQ = [
  ['How does Armerd know what suits me?', 'You tell us your sport, your level and how you like to play. We show gear that fits that profile first and explain why, from what your club actually has in stock.'],
  ['What does “reserved at your club” mean?', 'When you order for pickup, the item is taken out of stock and held at the club desk under your name. It won’t sell to anyone else while it waits for you.'],
  ['How does same-day delivery work?', 'Order before your club’s daily cut-off and it goes out the same day. The cut-off and delivery area are shown at checkout.'],
  ['Can I try a racquet before I buy it?', 'Yes, at clubs that run demos. Book a demo, play a session, and if you buy the same model the demo is often credited back. Each club sets its own demo terms.'],
  ['Can I get my racquet strung?', 'Yes. Add stringing when you order and choose your string and tension. It’s strung before pickup or delivery, and we tell you when it’s ready.'],
  ['Do I need an account for each club?', 'No. One Armerd account works at every club. Members can link their membership and charge purchases to their club account.']
];

const SECTION_IDS = ['levels', 'gear', 'style', 'get-it', 'demo'];

// ---------------- Small interaction hooks (scoped to this page) ----------------

// Fades an element up into place the first time it scrolls into view.
function Reveal({ className = '', children, ...rest }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setShown(true); return; }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setShown(true); io.disconnect(); }
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`${className} mk-reveal${shown ? ' mk-reveal-on' : ''}`} {...rest}>{children}</div>;
}

// A pill that slides to sit behind whichever tab/chip is active, measured from the live DOM.
function useSlideIndicator(activeKey, extraDeps = []) {
  const wrapRef = useRef(null);
  const itemRefs = useRef(new Map());
  const [rect, setRect] = useState(null);
  const registerItem = (key) => (el) => { if (el) itemRefs.current.set(key, el); else itemRefs.current.delete(key); };

  useLayoutEffect(() => {
    const measure = () => {
      const wrap = wrapRef.current;
      const el = itemRefs.current.get(activeKey);
      if (!wrap || !el) { setRect(null); return; }
      const w = wrap.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      setRect({ left: b.left - w.left, top: b.top - w.top, width: b.width, height: b.height });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey, ...extraDeps]);

  return { wrapRef, registerItem, rect };
}
const pillStyle = (r) => r && { transform: `translate(${r.left}px, ${r.top}px)`, width: r.width, height: r.height };

// Highlights the nav link for whichever section is currently in view.
function useScrollSpy(ids) {
  const [active, setActive] = useState(ids[0]);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter(Boolean);
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) setActive(visible[0].target.id);
    }, { rootMargin: '-30% 0px -60% 0px' });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);
  return active;
}

function useScrollProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const scrollable = h.scrollHeight - h.clientHeight;
      setP(scrollable > 0 ? Math.min(1, h.scrollTop / scrollable) : 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);
  return p;
}

// Counts up to a number once, when `active` first becomes true.
function useCountUp(target, active) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setN(target); return; }
    let raf;
    const start = performance.now();
    const dur = 700;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, active]);
  return n;
}

// ---------------------------------------------------------------------------

export default function Landing() {
  const active = useScrollSpy(SECTION_IDS);
  const navSlide = useSlideIndicator(active);
  const progress = useScrollProgress();

  return (
    <div className="mk">
      <header className="mk-nav">
        <span className="mk-progress-track"><span className="mk-progress-bar" style={{ transform: `scaleX(${progress})` }} /></span>
        <div className="mk-wrap mk-nav-inner">
          <Link to="/" className="brand mk-brand"><Mark className="mark" />armerd</Link>
          <nav className="mk-links mk-slide-group" aria-label="Sections" ref={navSlide.wrapRef}>
            {navSlide.rect && <span className="mk-slide-pill mk-pill-bar" style={{ transform: `translateX(${navSlide.rect.left}px)`, width: navSlide.rect.width }} />}
            <a href="#levels" ref={navSlide.registerItem('levels')} className={active === 'levels' ? 'on' : ''}>Find your level</a>
            <a href="#gear" ref={navSlide.registerItem('gear')} className={active === 'gear' ? 'on' : ''}>In stock</a>
            <a href="#style" ref={navSlide.registerItem('style')} className={active === 'style' ? 'on' : ''}>Your style</a>
            <a href="#get-it" ref={navSlide.registerItem('get-it')} className={active === 'get-it' ? 'on' : ''}>Same day</a>
            <a href="#demo" ref={navSlide.registerItem('demo')} className={active === 'demo' ? 'on' : ''}>Demo</a>
          </nav>
          <div className="mk-nav-cta">
            <Link to="/login/club" className="mk-signin">Club sign in</Link>
            <Link to="/store" className="btn primary small">Find your club</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mk-hero">
          <CourtLines />
          <SportIcon sport="Badminton" className="mk-hero-icon" />
          <div className="mk-wrap mk-hero-inner">
            <div className="mk-hero-copy">
              <p className="mk-eyebrow">Badminton · Pickleball · Padel · Basketball · Table Tennis</p>
              <h1>Gear that fits <span className="mk-accent-text">how you play.</span></h1>
              <p className="mk-lede">
                Armerd matches racquets, strings and shoes to your level and playing style, from the
                shop at the club where you play. Get it delivered the same day, or pick it up at your
                club, where it’s held for you.
              </p>
              <div className="mk-cta-row">
                <a href="#levels" className="btn accent big">Find gear for my game</a>
                <Link to="/store" className="btn big mk-ghost">Browse my club’s shop</Link>
              </div>
              <p className="mk-fine">One account for every Armerd club.</p>
            </div>
            <HeroVisual />
          </div>
        </section>

        <Marquee />
        <TrustBar />
        <CategoryGrid />

        <section id="levels" className="mk-section">
          <div className="mk-wrap">
            <Reveal className="mk-head">
              <Eyebrow n="01">Start with your level</Eyebrow>
              <h2>Only the gear that makes sense for you.</h2>
              <p className="mk-sub">Beginners don’t need a pro frame, and advanced players don’t want a starter kit. Choose where you are and see what to look for.</p>
            </Reveal>
            <LevelPicker />
          </div>
        </section>

        <section id="gear" className="mk-section mk-dark">
          <div className="mk-wrap">
            <Reveal className="mk-head mk-head-row">
              <div>
                <Eyebrow n="02">In stock now</Eyebrow>
                <h2>Real gear, on real club shelves.</h2>
                <p className="mk-sub mk-sub-dark">Live stock from Armerd clubs, across every sport. Reserve it at the club or have it delivered today.</p>
              </div>
            </Reveal>
            <Showcase />
          </div>
        </section>

        <BrandsRow />

        <section id="style" className="mk-section mk-dark">
          <div className="mk-wrap mk-split">
            <Reveal>
              <Eyebrow n="03">Matched to your playing style</Eyebrow>
              <h2>Tell us how you play. We’ll show what fits.</h2>
              <p className="mk-body">
                Big serves from the baseline, quick hands at the net, heavy topspin or pure touch.
                Armerd reads your style and puts the gear that suits it first, with a plain-language
                reason for every match.
              </p>
              <ul className="mk-ticks mk-ticks-dark">
                <li>Filter by level, style, sport and budget.</li>
                <li>See why each item matches you.</li>
                <li>Only what your club has in stock right now.</li>
              </ul>
            </Reveal>
            <Reveal><StyleVisual /></Reveal>
          </div>
        </section>

        <section id="get-it" className="mk-section">
          <div className="mk-wrap">
            <Reveal className="mk-head">
              <Eyebrow n="04">Getting it</Eyebrow>
              <h2>In your hands today. Your choice how.</h2>
            </Reveal>
            <Reveal className="mk-ways mk-reveal-stagger">
              <article className="mk-way mk-way-on">
                <span className="mk-way-fold" aria-hidden="true" />
                <span className="mk-way-num" aria-hidden="true">01</span>
                <span className="mk-way-k">Same-day delivery</span>
                <h3>Order by the cut-off, play with it tonight.</h3>
                <p>Your club ships from its own shelf, so there’s no warehouse wait. Track it from packed to at your door.</p>
              </article>
              <article className="mk-way">
                <span className="mk-way-num" aria-hidden="true">02</span>
                <span className="mk-way-k">Reserved at your club</span>
                <h3>Pick it up where you play.</h3>
                <p>It’s held at the desk under your name the moment you order. Collect it before your session, strung if you asked.</p>
              </article>
              <article className="mk-way">
                <span className="mk-way-num" aria-hidden="true">03</span>
                <span className="mk-way-k">Strung and ready</span>
                <h3>Choose your string and tension.</h3>
                <p>Add stringing to any racquet. The club’s stringer does it before handover, and we tell you when it’s done.</p>
              </article>
            </Reveal>
          </div>
        </section>

        <section id="demo" className="mk-section mk-soft">
          <div className="mk-wrap mk-split">
            <Reveal>
              <Eyebrow n="05">Try before you buy</Eyebrow>
              <h2>Demo it on court, then decide.</h2>
              <p className="mk-body mk-body-light">
                Not sure between two frames? Book a demo at a club near you, play a real session and
                buy the one that feels right. See which clubs have the demo free and which have it
                in stock, before you leave home.
              </p>
              <ol className="mk-mini-steps">
                <li><strong>Pick a model</strong> and see demo availability club by club.</li>
                <li><strong>Book a slot</strong> and collect it at the desk.</li>
                <li><strong>Buy it</strong>, reserved at that club or delivered same day.</li>
              </ol>
            </Reveal>
            <Reveal><DemoVisual /></Reveal>
          </div>
        </section>

        <section className="mk-section">
          <div className="mk-wrap">
            <Reveal className="mk-head">
              <Eyebrow n="06">Built for</Eyebrow>
              <h2>Every level, every sport we cover.</h2>
            </Reveal>
            <Reveal className="mk-levels-strip mk-reveal-stagger">
              {LEVELS.map((l, i) => (
                <div key={l.key} className="mk-level-card">
                  <span className="mk-step-n">0{i + 1}</span>
                  <h3>{l.label}</h3>
                  <p>{l.blurb}</p>
                </div>
              ))}
            </Reveal>
          </div>
        </section>

        <section id="faq" className="mk-section mk-soft">
          <div className="mk-wrap mk-faq">
            <Reveal className="mk-head">
              <Eyebrow n="07">Questions</Eyebrow>
              <h2>Common questions</h2>
            </Reveal>
            <Reveal className="mk-faq-list mk-reveal-stagger">
              {FAQ.map(([q, a], i) => (
                <details key={q}>
                  <summary>
                    <span className="mk-faq-row">
                      <span className="mk-faq-n">{String(i + 1).padStart(2, '0')}</span>
                      <span className="mk-faq-q">{q}</span>
                    </span>
                    <span className="mk-faq-icon" aria-hidden="true" />
                  </summary>
                  <p>{a}</p>
                </details>
              ))}
            </Reveal>
          </div>
        </section>

        <section className="mk-final">
          <Reveal className="mk-wrap mk-final-inner">
            <h2>Find the gear that fits your game.</h2>
            <p>From the club where you play, today.</p>
            <Link to="/store" className="btn accent big">Find your club</Link>
          </Reveal>
        </section>

        <section id="clubs" className="mk-clubs">
          <Reveal className="mk-wrap mk-clubs-inner">
            <div>
              <Eyebrow>Run a club?</Eyebrow>
              <h2>Your pro shop on Armerd is free.</h2>
              <p className="mk-body">
                Inventory, point of sale, stringing and member billing cost nothing. Your stock
                becomes an online store for your players, and Armerd earns {FEE} on online orders only.
              </p>
            </div>
            <Link to="/register?club=1" className="btn accent big">Set up your club</Link>
          </Reveal>
        </section>
      </main>

      <footer className="mk-foot">
        <div className="mk-wrap mk-foot-inner">
          <span className="brand mk-brand"><Mark className="mark" />armerd</span>
          <nav className="mk-foot-links" aria-label="Footer">
            <Link to="/store">Find a club</Link>
            <Link to="/register">Create an account</Link>
            <Link to="/register?club=1">For clubs</Link>
            <Link to="/login/club">Club sign in</Link>
          </nav>
          <span className="muted small">© {new Date().getFullYear()} Armerd</span>
        </div>
      </footer>
    </div>
  );
}

// A small bordered numeral + label used as the stamp-style section tag.
function Eyebrow({ n, children }) {
  return (
    <div className="mk-tag">
      {n && <span className="mk-tag-n">{n}</span>}
      <span className="mk-tag-label">{children}</span>
    </div>
  );
}

// A bold, hand-drawn line-art mark per sport. Ink stroke + accent fill, no external assets.
function SportIcon({ sport, className = '' }) {
  const grid = { stroke: 'currentColor', strokeWidth: 1, opacity: 0.55 };
  switch (sport) {
    case 'Tennis':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="18" cy="17" rx="13" ry="15" fill="none" stroke="currentColor" strokeWidth="2.6" />
          <path d="M18 3v28M6 11h24M5 17h26M6 23h24M11 5v24M25 5v24" fill="none" {...grid} />
          <line x1="18" y1="32" x2="18" y2="45" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <circle cx="37" cy="34" r="8" fill="var(--accent)" stroke="currentColor" strokeWidth="2.2" />
          <path d="M31 29q6 5 0 10M43 29q-6 5 0 10" fill="none" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      );
    case 'Badminton':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="15" cy="14" rx="10.5" ry="12" fill="none" stroke="currentColor" strokeWidth="2.6" />
          <path d="M15 2v24M6 8h18M5 14h20M6 20h18M9.5 4v20M20.5 4v20" fill="none" {...grid} />
          <line x1="15" y1="26" x2="15" y2="45" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <circle cx="37" cy="9" r="3.4" fill="currentColor" />
          <path d="M37 9 46 1M37 9 47 7M37 9 45 14M37 9 40 17" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      );
    case 'Padel':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <path d="M17 2C9 2 4 9 4 18c0 10 6 16 13 16s13-6 13-16C30 9 25 2 17 2Z" fill="none" stroke="currentColor" strokeWidth="2.6" />
          {[[11, 11], [17, 10], [23, 12], [10, 18], [17, 17], [24, 19], [12, 25], [18, 24], [23, 26]].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="1.4" fill="currentColor" />
          ))}
          <line x1="17" y1="34" x2="17" y2="45" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          <circle cx="38" cy="33" r="7.5" fill="var(--accent)" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      );
    case 'Pickleball':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <ellipse cx="17" cy="16" rx="14" ry="15" fill="none" stroke="currentColor" strokeWidth="2.6" />
          {[[10, 9], [17, 7], [24, 9], [8, 16], [17, 15], [26, 16], [10, 23], [17, 24], [24, 23]].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="1.5" fill="currentColor" />
          ))}
          <line x1="17" y1="31" x2="17" y2="45" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" />
          <circle cx="38" cy="34" r="7.5" fill="var(--accent)" stroke="currentColor" strokeWidth="2.2" />
          {[[34, 30], [41, 31], [36, 36], [42, 37], [35, 40]].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r="1" fill="currentColor" />
          ))}
        </svg>
      );
    case 'Table Tennis':
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="14" fill="var(--accent)" stroke="currentColor" strokeWidth="2.6" />
          <line x1="7" y1="26" x2="29" y2="26" stroke="currentColor" strokeWidth="2" />
          <line x1="18" y1="32" x2="18" y2="45" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          <circle cx="38" cy="14" r="6" fill="#fff" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      );
    case 'Basketball':
    default:
      return (
        <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="19" fill="var(--accent)" stroke="currentColor" strokeWidth="2.6" />
          <path d="M5 24h38M24 5v38M10 10q14 14 0 28M38 10q-14 14 0 28" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
  }
}

// A bold repeating ticker of the sports Armerd covers, sitting between the hero and the page body.
function Marquee() {
  const row = (key) => (
    <div className="mk-marquee-row" key={key} aria-hidden={key === 'b' ? 'true' : undefined}>
      {SHOWCASE_SPORTS.map((s) => (
        <span key={s} className="mk-marquee-item">
          <SportIcon sport={s} className="mk-marquee-icon" />{s}
        </span>
      ))}
    </div>
  );
  return (
    <div className="mk-marquee" role="presentation">
      <div className="mk-marquee-track">
        {row('a')}
        {row('b')}
      </div>
    </div>
  );
}

const TRUST_ITEMS = [
  ['Reserved for you', 'Pickup orders are held at the desk the moment you order.'],
  ['Real shelf stock', 'Every listing is live inventory at a real club, not a warehouse guess.'],
  ['5% only on delivery', 'In-store and pickup orders carry no Armerd fee, ever.'],
  ['Free returns', 'Unused gear can go back within your club’s return window.']
];

function TrustBar() {
  return (
    <div className="mk-trust">
      <div className="mk-wrap mk-trust-inner">
        {TRUST_ITEMS.map(([k, v]) => (
          <div key={k} className="mk-trust-item">
            <strong>{k}</strong>
            <span>{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function CategoryGrid() {
  return (
    <section className="mk-section mk-cat-section">
      <div className="mk-wrap">
        <h2 className="mk-cat-h">Shop by sport</h2>
        <div className="mk-cat-grid">
          {[...SHOWCASE_SPORTS, 'Everything'].map((s) => (
            <Link key={s} to={s === 'Everything' ? '/store' : `/store?sport=${encodeURIComponent(s)}`} className="mk-cat-tile">
              {s === 'Everything' ? <span className="mk-cat-all" aria-hidden="true">★</span> : <SportIcon sport={s} className="mk-cat-icon" />}
              <span>{s}</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

const BRANDS = ['Yonex', 'Li-Ning', 'Joola', 'Selkirk', 'Bullpadel', 'Nox', 'Spalding', 'Wilson', 'Nike', 'Butterfly', 'Stiga', 'Asics'];

function BrandsRow() {
  return (
    <div className="mk-brands">
      <div className="mk-wrap mk-brands-inner">
        <span className="mk-brands-label">Real brands on real shelves</span>
        <div className="mk-brands-list">
          {BRANDS.map((b) => <span key={b} className="mk-brand-item">{b}</span>)}
        </div>
      </div>
    </div>
  );
}

function LevelPicker() {
  const [sport, setSport] = useState('Badminton');
  const [level, setLevel] = useState('new');
  const current = LEVELS.find((l) => l.key === level);
  const sportSlide = useSlideIndicator(sport);
  const levelSlide = useSlideIndicator(level);

  return (
    <Reveal className="mk-picker">
      <div className="mk-picker-bar">
        <div className="chips mk-slide-group" role="group" aria-label="Sport" ref={sportSlide.wrapRef}>
          {sportSlide.rect && <span className="mk-slide-pill" style={pillStyle(sportSlide.rect)} />}
          {SPORTS.map((s) => (
            <button key={s} ref={sportSlide.registerItem(s)} type="button" className={'chip' + (s === sport ? ' on' : '')} aria-pressed={s === sport} onClick={() => setSport(s)}>{s}</button>
          ))}
        </div>
      </div>
      <div className="mk-level-tabs mk-slide-group" role="tablist" aria-label="Level" ref={levelSlide.wrapRef}>
        {levelSlide.rect && <span className="mk-slide-pill mk-pill-card" style={pillStyle(levelSlide.rect)} />}
        {LEVELS.map((l) => (
          <button key={l.key} ref={levelSlide.registerItem(l.key)} type="button" role="tab" aria-selected={l.key === level} className={'mk-level-tab' + (l.key === level ? ' on' : '')} onClick={() => setLevel(l.key)}>
            <strong>{l.short}</strong>
            <span>{l.blurb}</span>
          </button>
        ))}
      </div>
      <div key={sport + '|' + level} className="mk-picks mk-fade-swap" role="tabpanel" aria-label={`${current.label} ${sport} gear`}>
        {PICKS[sport][level].map(([item, spec, why]) => (
          <div key={item} className="mk-pick">
            <span className="pill">{item}</span>
            <strong>{spec}</strong>
            <span className="muted">{why}</span>
          </div>
        ))}
      </div>
      <div className="mk-picker-foot">
        <span className="muted">What to look for as {current.who} {sport.toLowerCase()} player.</span>
        <Link to="/store" className="btn primary">See {current.short.toLowerCase()} {sport.toLowerCase()} gear at my club</Link>
      </div>
    </Reveal>
  );
}

const SHOWCASE_SPORTS = ['Badminton', 'Pickleball', 'Padel', 'Basketball', 'Table Tennis'];
const LEVEL_FILTERS = [['', 'Any level'], ['Beginner', 'Beginner'], ['Intermediate', 'Intermediate'], ['Advanced', 'Advanced'], ['Pro', 'Pro']];

function Showcase() {
  const { data, error } = useApi('/store/showcase');
  const [sport, setSport] = useState('Badminton');
  const [level, setLevel] = useState('');
  const sportSlide = useSlideIndicator(sport, [data]);
  const levelSlide = useSlideIndicator(level, [data]);
  const total = useCountUp(data?.products?.length ?? 0, !!data);

  if (error) return <div className="mk-gear-empty">Stock is unavailable right now. <Link to="/store">Browse club shops</Link></div>;
  const all = data?.products || [];
  const count = (s) => all.filter((p) => p.sport === s).length;
  const items = all.filter((p) => p.sport === sport && (!level || p.level === level || p.level === 'All levels')).slice(0, 8);

  return (
    <div className="mk-gear">
      <div className="mk-gear-bar">
        <div className="mk-sport-tabs mk-slide-group" role="tablist" aria-label="Sport" ref={sportSlide.wrapRef}>
          {sportSlide.rect && <span className="mk-slide-pill mk-pill-tab" style={pillStyle(sportSlide.rect)} />}
          {SHOWCASE_SPORTS.map((s) => (
            <button key={s} ref={sportSlide.registerItem(s)} type="button" role="tab" aria-selected={s === sport} className={'mk-sport-tab' + (s === sport ? ' on' : '')} onClick={() => setSport(s)}>
              <SportIcon sport={s} className="mk-sport-tab-icon" />{s}{data && <span className="mono">{count(s)}</span>}
            </button>
          ))}
        </div>
        <div className="chips mk-slide-group" role="group" aria-label="Level" ref={levelSlide.wrapRef}>
          {levelSlide.rect && <span className="mk-slide-pill" style={pillStyle(levelSlide.rect)} />}
          {LEVEL_FILTERS.map(([v, l]) => (
            <button key={l} ref={levelSlide.registerItem(v)} type="button" className={'chip' + (v === level ? ' on' : '')} aria-pressed={v === level} onClick={() => setLevel(v)}>{l}</button>
          ))}
        </div>
      </div>

      {!data ? (
        <div className="mk-gear-grid">{[0, 1, 2, 3].map((i) => <div key={i} className="mk-gear-card mk-skel" />)}</div>
      ) : items.length === 0 ? (
        <div className="mk-gear-empty">Nothing at this level in {sport.toLowerCase()} right now. Try another level.</div>
      ) : (
        <div key={sport + '|' + level} className="mk-gear-grid mk-fade-swap">
          {items.map((p) => (
            <Link key={p.id} to={`/store/${p.club.slug}/p/${p.id}`} className="mk-gear-card">
              <div className={'mk-gear-img mk-sport-' + p.sport.toLowerCase().replace(/\s+/g, '-')}>
                <SportIcon sport={p.sport} className="mk-gear-icon" />
                {p.level && <span className={'mk-level-pill' + (p.level === 'All levels' ? ' all' : '')}>{p.level}</span>}
              </div>
              <span className="muted small">{[p.brand, p.category].filter(Boolean).join(' · ')}</span>
              <strong>{p.name}</strong>
              <span className="mk-gear-price">{money(p.fromCents, p.currency)}</span>
              <span className="mk-gear-stock">
                <span className="mk-stock-dot" />
                {p.inStock <= 3 ? `Only ${p.inStock} left` : `${p.inStock} in stock`} at {p.club.name}
              </span>
            </Link>
          ))}
        </div>
      )}

      {data && (
        <div className="mk-gear-foot">
          <span className="muted">{total} products in stock across {data.clubCount} {data.clubCount === 1 ? 'club' : 'clubs'}.</span>
          <Link to="/store" className="btn primary">Find your club’s shop</Link>
        </div>
      )}
    </div>
  );
}

function CourtLines() {
  return (
    <svg className="mk-court" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="3">
        <rect x="120" y="60" width="960" height="480" />
        <line x1="120" y1="120" x2="1080" y2="120" />
        <line x1="120" y1="480" x2="1080" y2="480" />
        <line x1="600" y1="60" x2="600" y2="540" strokeDasharray="10 10" />
        <line x1="340" y1="120" x2="340" y2="480" />
        <line x1="860" y1="120" x2="860" y2="480" />
        <line x1="340" y1="300" x2="860" y2="300" />
      </g>
    </svg>
  );
}

function HeroVisual() {
  return (
    <div className="mk-visual" aria-hidden="true">
      <div className="mk-till">
        <div className="mk-till-head">
          <strong>Matched for you</strong>
          <span className="pill lime">Intermediate · Baseliner</span>
        </div>
        <div className="mk-match">
          <span className="mk-thumb">B</span>
          <div className="mk-match-body">
            <strong>Astrox 88D Pro</strong>
            <span className="muted small">4U · G5 · Head heavy · HM Graphite</span>
            <span className="mk-why">Why: steep attacking power for rear-court smashes</span>
          </div>
          <span className="mono">₹18,900</span>
        </div>
        <div className="mk-match">
          <span className="mk-thumb">S</span>
          <div className="mk-match-body">
            <strong>Yonex BG80, 0.68 mm</strong>
            <span className="muted small">Strung at 26 lbs before pickup</span>
            <span className="mk-why">Why: sharp repulsion and crisp shuttle control</span>
          </div>
          <span className="mono">₹900</span>
        </div>
        <div className="mk-till-pay">
          <span className="mk-till-btn">Deliver today</span>
          <span className="mk-till-btn on">Reserve at my club</span>
        </div>
      </div>
      <div className="mk-float mk-float-a">
        <span className="dot now" />
        <div><strong>Held at the desk for you</strong><span>Riverside Racquet Club · until Sat</span></div>
      </div>
      <div className="mk-float mk-float-b">
        <span className="mk-float-k">Same day</span>
        <strong>Order by 2 pm</strong>
      </div>
    </div>
  );
}

function StyleVisual() {
  const styles = [['Baseliner', true], ['All-court', false], ['Net rusher', false], ['Counter-puncher', false]];
  const wants = [['Power', 2], ['Control', 4], ['Spin', 5], ['Comfort', 3]];
  return (
    <div className="mk-style-card" aria-hidden="true">
      <span className="small mk-dim">How do you play?</span>
      <div className="mk-style-chips">
        {styles.map(([s, on]) => <span key={s} className={'mk-style-chip' + (on ? ' on' : '')}>{s}</span>)}
      </div>
      <span className="small mk-dim">What matters most?</span>
      <div className="mk-bars">
        {wants.map(([w, n]) => (
          <div key={w} className="mk-bar">
            <span>{w}</span>
            <span className="mk-bar-track">{[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'on' : ''} style={{ transitionDelay: (i * 60) + 'ms' }} />)}</span>
          </div>
        ))}
      </div>
      <div className="mk-style-result">
        <span className="small mk-dim">Your profile</span>
        <strong>Spin-heavy baseliner</strong>
        <span className="small mk-dim">Mid-plus head · open string pattern · soft poly</span>
      </div>
    </div>
  );
}

function DemoVisual() {
  const clubs = [
    ['Riverside Badminton Club', '1.2 km', 'POS · Online', 'lime', '4 in stock'],
    ['Eastgate Pickleball Arena', '3.8 km', 'Pickup today', 'lime', '2 in stock'],
    ['Lakeview Courts', '5.1 km', 'In store only', '', '1 in stock']
  ];
  return (
    <div className="mk-demo-card" aria-hidden="true">
      <div className="mk-demo-top">
        <span className="mk-thumb">P</span>
        <div>
          <strong>Ben Johns Perseus 16mm</strong>
          <span className="muted small">7.9 oz · Raw Carbon · live venue stock</span>
        </div>
      </div>
      {clubs.map(([name, dist, demo, tone, stock]) => (
        <div key={name} className="mk-demo-row">
          <div>
            <strong>{name}</strong>
            <span className="muted small">{dist} · {stock}</span>
          </div>
          <span className={'pill ' + tone}>{demo}</span>
        </div>
      ))}
      <span className="mk-till-btn on mk-demo-btn">Reserve at Riverside</span>
    </div>
  );
}
