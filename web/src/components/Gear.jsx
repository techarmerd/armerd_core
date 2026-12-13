import { useId } from 'react';
import { dist } from '../units.js';
import { Link } from 'react-router-dom';
import { money } from '../format.js';
import { assetUrl } from '../api.js';

// Hand-drawn SVG gear, so the shop has imagery without stock photos. The illustration is chosen
// from a product's sport + category (or just a category / sport name), and picks up the sport's
// colour from the nearest [data-sport] ancestor via --sc.
export function gearKind({ sport = '', category = '', name = '' } = {}) {
  const t = `${sport} ${category} ${name}`.toLowerCase();
  const has = (...w) => w.some((x) => t.includes(x));
  // "table tennis" must be checked before "tennis".
  const s = has('table tennis') ? 'tt' : has('squash') ? 'squash' : has('volley') ? 'volley' : has('cricket') ? 'cricket'
    : has('football', 'soccer') ? 'football' : has('swim') ? 'swimming' : has('cycl', 'bike', 'bicycle') ? 'cycling'
    : has('badminton') ? 'badminton' : has('padel') ? 'padel'
    : has('pickle') ? 'pickle' : has('basket') ? 'basket' : has('tennis') ? 'tennis' : '';
  // Non-gear categories are matched on the category alone, so e.g. "Ball bag" in Equipment stays a cone.
  const c = category.toLowerCase();
  if (c.includes('apparel') || c.includes('swimwear')) return 'shirt';
  if (c.includes('bag') || c.includes('case')) return 'bag';
  if (c.includes('protective') || c.includes('eyewear')) return 'shield';
  if (c.includes('equipment') || c.includes('hoop') || c.includes('table') || c.includes('robot')) return 'cone';
  if (c.includes('rubber')) return 'ttbat';
  if (has('shoe', 'footwear', 'boot', 'spike')) return 'shoe';
  if (has('grip', 'glue', 'accessor')) return 'grip';
  // Balls: match the word "ball(s)" (or Pickleballs / Basketballs) and "shuttle".
  if (c === 'pickleballs' || c === 'basketballs' || /\bballs?\b|shuttle/.test(t)) {
    if (/shuttle/.test(name.toLowerCase()) || s === 'badminton' || (s === '' && has('shuttle'))) return 'shuttle';
    return { pickle: 'pickleball', basket: 'basketball', tt: 'ttball', squash: 'squashball', cricket: 'cricketball', volley: 'volleyball', football: 'football' }[s] || 'tennisball';
  }
  if (has('string') && !has('shuttle')) return 'reel';
  if (s === 'cricket') return 'cricketbat';
  if (s === 'tt') return 'ttbat';
  return { squash: 'squash', volley: 'volleyball', football: 'football', swimming: 'swimming', cycling: 'cycling', basket: 'basketball', badminton: 'badminton', padel: 'padel', pickle: 'paddle' }[s] || 'tennis';
}

// The hero illustration used for each sport (tiles, guides).
export const SPORT_KIND = {
  Badminton: 'badminton', Pickleball: 'paddle', Padel: 'padel', Basketball: 'basketball', 'Table Tennis': 'ttbat',
  Squash: 'squash', Tennis: 'tennis', Cricket: 'cricketbat', Football: 'football', Volleyball: 'volleyball',
  Swimming: 'swimming', Cycling: 'cycling'
};

const MAIN = 'var(--sc, #2446a8)';
const DARK = '#15171c';
const LIME = '#d4ee3f';
const STRING = '#ffffffd9';

function StringBed({ id, cx, cy, rx, ry, gap }) {
  const lines = [];
  for (let x = cx - rx; x <= cx + rx; x += gap) lines.push(<line key={'v' + x} x1={x} y1={cy - ry} x2={x} y2={cy + ry} />);
  for (let y = cy - ry; y <= cy + ry; y += gap) lines.push(<line key={'h' + y} x1={cx - rx} y1={y} x2={cx + rx} y2={y} />);
  return (
    <>
      <clipPath id={id}><ellipse cx={cx} cy={cy} rx={rx} ry={ry} /></clipPath>
      <g clipPath={`url(#${id})`} stroke={STRING} strokeWidth="1.2">{lines}</g>
    </>
  );
}

export function Gear({ kind, product, className = '', title }) {
  const uid = useId().replace(/:/g, '');
  const k = kind || gearKind(product);
  let art;
  switch (k) {
    case 'tennis':
      art = (
        <g transform="rotate(38 60 62)">
          <rect x="56" y="78" width="8" height="32" rx="3" fill={DARK} />
          <path d="M56 84h8M56 90h8M56 96h8" stroke="#ffffff55" strokeWidth="1.5" />
          <path d="M50 66 L57 80 M70 66 L63 80" stroke={MAIN} strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="60" cy="40" rx="25" ry="30" fill="#ffffff22" />
          <StringBed id={uid} cx={60} cy={40} rx={22} ry={27} gap={5.5} />
          <ellipse cx="60" cy="40" rx="25" ry="30" fill="none" stroke={MAIN} strokeWidth="6" />
          <circle cx="60" cy="12" r="2.5" fill={LIME} />
        </g>
      );
      break;
    case 'badminton':
      art = (
        <g transform="rotate(38 60 62)">
          <rect x="56" y="92" width="8" height="20" rx="3" fill={MAIN} />
          <rect x="58.5" y="60" width="3" height="34" fill={DARK} />
          <path d="M47 56 L58.5 66 M73 56 L61.5 66" stroke={DARK} strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="60" cy="34" rx="20" ry="26" fill="#ffffff22" />
          <StringBed id={uid} cx={60} cy={34} rx={18} ry={24} gap={4} />
          <ellipse cx="60" cy="34" rx="20" ry="26" fill="none" stroke={MAIN} strokeWidth="5" />
        </g>
      );
      break;
    case 'padel':
      art = (
        <g transform="rotate(32 60 62)">
          <rect x="54" y="72" width="12" height="38" rx="4" fill={DARK} />
          <path d="M54 82h12M54 90h12M54 98h12" stroke="#ffffff44" strokeWidth="1.5" />
          <path d="M60 6C88 6 98 30 92 50 88 64 76 74 60 74 44 74 32 64 28 50 22 30 32 6 60 6Z" fill={MAIN} />
          <path d="M60 12C82 12 90 31 85 48 82 59 73 67 60 67 47 67 38 59 35 48 30 31 38 12 60 12Z" fill="none" stroke="#ffffff66" strokeWidth="2" />
          {[[60, 24], [50, 28], [70, 28], [44, 38], [56, 38], [64, 38], [76, 38], [50, 48], [60, 48], [70, 48], [56, 58], [64, 58]].map(([x, y]) => <circle key={x + '-' + y} cx={x} cy={y} r="2.6" fill="#ffffffcc" />)}
        </g>
      );
      break;
    case 'paddle':
      art = (
        <g transform="rotate(32 60 62)">
          <rect x="54" y="72" width="12" height="38" rx="4" fill={DARK} />
          <path d="M54 82h12M54 90h12M54 98h12" stroke="#ffffff44" strokeWidth="1.5" />
          <rect x="31" y="8" width="58" height="68" rx="20" fill={MAIN} />
          <rect x="37" y="14" width="46" height="56" rx="15" fill="none" stroke="#ffffff66" strokeWidth="2" />
          <path d="M60 22v40M44 42h32" stroke="#ffffff22" strokeWidth="10" strokeLinecap="round" />
          <circle cx="60" cy="42" r="6" fill={LIME} />
        </g>
      );
      break;
    case 'shoe':
      art = (
        <g>
          <path d="M10 78V54c0-4 3-6 7-6h14c7 0 9-6 17-10l8-4c4-2 8 0 10 4 4 10 16 16 30 20 10 3 14 8 14 16v6H10Z" fill={MAIN} />
          <path d="M36 48c10-2 16-6 22-12 6 8 14 14 26 18-14 2-34 2-48-6Z" fill="#ffffff2e" />
          <path d="M52 44l8 6M60 40l8 8M68 44l8 6" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M10 78h104v8c0 4-2 8-6 8H16c-4 0-6-4-6-8v-8Z" fill="#fff" stroke={DARK} strokeWidth="3" />
          <path d="M14 86h96" stroke={LIME} strokeWidth="3" />
          <path d="M18 66h20" stroke={LIME} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
      break;
    case 'tennisball':
      art = (
        <g>
          <circle cx="60" cy="60" r="38" fill={LIME} />
          <path d="M26 30c20 16 20 44 0 60M94 30c-20 16-20 44 0 60" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
          <circle cx="60" cy="60" r="38" fill="none" stroke="#00000018" strokeWidth="2" />
        </g>
      );
      break;
    case 'pickleball':
      art = (
        <g>
          <circle cx="60" cy="60" r="38" fill="#f6c945" />
          {[[60, 30], [44, 38], [76, 38], [34, 54], [52, 52], [68, 52], [86, 54], [44, 68], [60, 66], [76, 68], [52, 82], [68, 82], [60, 92]].map(([x, y]) => <circle key={x + '-' + y} cx={x} cy={y} r="4" fill="#b8921f" />)}
        </g>
      );
      break;
    case 'basketball':
      art = (
        <g>
          <circle cx="60" cy="60" r="40" fill="#e0782e" />
          <g fill="none" stroke={DARK} strokeWidth="3"><path d="M60 20v80M20 60h80M30 28c16 14 16 50 0 64M90 28c-16 14-16 50 0 64" /></g>
        </g>
      );
      break;
    case 'shuttle':
      art = (
        <g transform="rotate(-28 60 60)">
          <path d="M34 12 86 12 70 76 50 76Z" fill="#ffffffee" stroke="#00000022" strokeWidth="1.5" />
          <path d="M44 12 54 76M60 12v64M76 12 66 76" stroke="#15171c22" strokeWidth="1.5" />
          <path d="M34 12Q60 22 86 12" fill="none" stroke={DARK} strokeWidth="3" />
          <path d="M44 48Q60 54 76 48" fill="none" stroke={MAIN} strokeWidth="3" />
          <ellipse cx="60" cy="86" rx="13" ry="12" fill={MAIN} />
          <ellipse cx="56" cy="82" rx="4" ry="3" fill="#ffffff55" />
        </g>
      );
      break;
    case 'grip':
      art = (
        <g>
          <circle cx="60" cy="60" r="36" fill={MAIN} />
          <circle cx="60" cy="60" r="28" fill="#ffffff22" />
          <circle cx="60" cy="60" r="20" fill="none" stroke="#ffffff55" strokeWidth="3" />
          <circle cx="60" cy="60" r="12" fill="#ffffff" />
          <circle cx="60" cy="60" r="6" fill={DARK} opacity=".15" />
          <path d="M92 70c10 6 14 14 14 22l-16-4Z" fill={LIME} />
        </g>
      );
      break;
    case 'reel':
      art = (
        <g>
          <rect x="22" y="22" width="76" height="76" rx="10" fill={DARK} opacity=".1" />
          <circle cx="60" cy="60" r="36" fill={MAIN} />
          {[26, 20, 14].map((r) => <circle key={r} cx="60" cy="60" r={r} fill="none" stroke="#ffffff55" strokeWidth="2" />)}
          <circle cx="60" cy="60" r="7" fill="#fff" />
        </g>
      );
      break;
    case 'shirt':
      art = (
        <g>
          <path d="M38 22 52 14Q60 24 68 14L82 22 102 42 90 56 80 48V102H40V48L30 56 18 42Z" fill={MAIN} />
          <path d="M52 14Q60 24 68 14" fill="none" stroke="#ffffffaa" strokeWidth="3" />
          <path d="M40 48V102M80 48V102" stroke="#00000014" strokeWidth="1" />
          <circle cx="60" cy="52" r="6" fill={LIME} />
          <path d="M40 94h40" stroke="#ffffff55" strokeWidth="3" />
        </g>
      );
      break;
    case 'bag':
      art = (
        <g>
          <path d="M40 46Q60 20 80 46" fill="none" stroke={DARK} strokeWidth="5" strokeLinecap="round" />
          <rect x="14" y="44" width="92" height="52" rx="16" fill={MAIN} />
          <path d="M14 66h92" stroke="#ffffff44" strokeWidth="2" />
          <rect x="34" y="72" width="30" height="18" rx="5" fill="#ffffff2e" />
          <circle cx="86" cy="78" r="5" fill={LIME} />
        </g>
      );
      break;
    case 'shield':
      art = (
        <g>
          <path d="M60 10 98 24V56C98 80 80 98 60 108 40 98 22 80 22 56V24Z" fill={MAIN} />
          <path d="M60 20 88 30V56C88 74 74 88 60 96 46 88 32 74 32 56V30Z" fill="none" stroke="#ffffff66" strokeWidth="2.5" />
          <path d="M60 38v36M42 56h36" stroke={LIME} strokeWidth="8" strokeLinecap="round" />
        </g>
      );
      break;
    case 'cone':
      art = (
        <g>
          <path d="M60 12 86 92H34Z" fill="#e8742a" />
          <path d="M52 40h16l4 14H48ZM44 66h32l3 12H41Z" fill="#fff" opacity=".9" />
          <rect x="24" y="92" width="72" height="9" rx="3" fill={DARK} />
        </g>
      );
      break;
    case 'squash':
      art = (
        <g transform="rotate(38 60 62)">
          <rect x="56" y="88" width="8" height="24" rx="3" fill={DARK} />
          <rect x="58.5" y="58" width="3" height="32" fill={DARK} />
          <path d="M48 52 L58.5 64 M72 52 L61.5 64" stroke={DARK} strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="60" cy="32" rx="17" ry="24" fill="#ffffff22" />
          <StringBed id={uid} cx={60} cy={32} rx={15} ry={22} gap={4} />
          <ellipse cx="60" cy="32" rx="17" ry="24" fill="none" stroke={MAIN} strokeWidth="5" />
          <rect x="54" y="6" width="12" height="4" rx="2" fill={LIME} />
        </g>
      );
      break;
    case 'ttbat':
      art = (
        <g transform="rotate(32 60 62)">
          <rect x="54" y="66" width="12" height="40" rx="5" fill="#d9a86c" />
          <path d="M54 80h12M54 88h12" stroke="#00000022" strokeWidth="1.5" />
          <circle cx="60" cy="38" r="30" fill={MAIN} />
          <circle cx="60" cy="38" r="24" fill="none" stroke="#ffffff55" strokeWidth="2" />
          <path d="M46 60 Q60 70 74 60" fill="none" stroke="#d9a86c" strokeWidth="8" />
          <circle cx="60" cy="38" r="5" fill="#fff" />
        </g>
      );
      break;
    case 'ttball':
      art = (<g><circle cx="60" cy="60" r="24" fill="#fff" stroke="#00000022" strokeWidth="2" /><ellipse cx="52" cy="52" rx="7" ry="5" fill="#00000010" /><ellipse cx="53" cy="51" rx="5" ry="3" fill="#fff" /></g>);
      break;
    case 'squashball':
      art = (<g><circle cx="60" cy="60" r="28" fill="#2b2b2b" /><circle cx="48" cy="52" r="5" fill="#f6c945" /><circle cx="48" cy="52" r="1.6" fill="#2b2b2b" /><ellipse cx="68" cy="44" rx="8" ry="4" fill="#ffffff22" /></g>);
      break;
    case 'cricketball':
      art = (
        <g>
          <circle cx="60" cy="60" r="34" fill="#b3261e" />
          <path d="M30 40c18 12 18 28 0 40M90 40c-18 12-18 28 0 40" fill="none" stroke="#fff" strokeWidth="2.5" strokeDasharray="4 3" strokeLinecap="round" />
          <path d="M60 28v64" stroke="#ffffff55" strokeWidth="1" />
        </g>
      );
      break;
    case 'cricketbat':
      art = (
        <g transform="rotate(24 60 62)">
          <rect x="54" y="74" width="12" height="36" rx="4" fill={MAIN} />
          <path d="M54 84h12M54 92h12M54 100h12" stroke="#ffffff55" strokeWidth="1.8" />
          <path d="M45 18c0-6 4-10 15-10s15 4 15 10v52l-6 8H51l-6-8Z" fill="#e8c98f" />
          <path d="M60 10v66" stroke="#b98a4a" strokeWidth="2" />
          <path d="M45 18c0-6 4-10 15-10s15 4 15 10v52l-6 8H51l-6-8Z" fill="none" stroke="#b98a4a" strokeWidth="2.5" />
          <rect x="53" y="22" width="14" height="22" rx="2" fill={MAIN} opacity=".85" />
        </g>
      );
      break;
    case 'volleyball':
      art = (
        <g>
          <circle cx="60" cy="60" r="40" fill="#fff" stroke={DARK} strokeWidth="2" />
          <g fill="none" strokeWidth="9" strokeLinecap="round">
            <path d="M24 46C46 60 74 60 96 46" stroke={MAIN} />
            <path d="M34 92C40 70 60 56 60 22" stroke="#f6c945" />
            <path d="M86 92C80 70 60 56 60 22" stroke={MAIN} opacity=".75" />
          </g>
          <circle cx="60" cy="60" r="40" fill="none" stroke={DARK} strokeWidth="2" />
        </g>
      );
      break;
    case 'football':
      art = (
        <g>
          <circle cx="60" cy="60" r="38" fill="#fff" stroke={DARK} strokeWidth="2.5" />
          <polygon points="60,47 72.4,56 67.6,70.5 52.4,70.5 47.6,56" fill={DARK} />
          <path d="M60 47V30M72.4 56l16-5.3M67.6 70.5l10 13.8M52.4 70.5l-10 13.8M47.6 56l-16-5.3" stroke={DARK} strokeWidth="2.5" />
          {[[60, 24], [92, 48], [80, 90], [40, 90], [28, 48]].map(([x, y]) => <circle key={x + '-' + y} cx={x} cy={y} r="6" fill={DARK} />)}
        </g>
      );
      break;
    case 'swimming':
      art = (
        <g>
          <path d="M18 56c0-8 7-13 18-13s16 6 24 6 13-6 24-6 18 5 18 13-7 13-18 13c-10 0-14-4-24-4s-14 4-24 4c-11 0-18-5-18-13Z" fill={DARK} />
          <rect x="24" y="47" width="27" height="17" rx="8" fill={MAIN} stroke="#fff" strokeWidth="2.5" />
          <rect x="69" y="47" width="27" height="17" rx="8" fill={MAIN} stroke="#fff" strokeWidth="2.5" />
          <path d="M26 78c8 5 16 5 24 0s16-5 24 0 16 5 24 0" fill="none" stroke={MAIN} strokeWidth="3.5" strokeLinecap="round" />
        </g>
      );
      break;
    case 'cycling':
      art = (
        <g>
          <circle cx="60" cy="60" r="36" fill="none" stroke={DARK} strokeWidth="5.5" />
          <circle cx="60" cy="60" r="30" fill="none" stroke={MAIN} strokeWidth="3" />
          <circle cx="60" cy="60" r="7" fill={MAIN} />
          <path d="M60 28v64M28 60h64M37 37l46 46M83 37L37 83" stroke={DARK} strokeWidth="1.6" opacity=".6" />
        </g>
      );
      break;
    default:
      art = <circle cx="60" cy="60" r="36" fill={MAIN} />;
  }
  return (
    <svg className={'gear ' + className} viewBox="0 0 120 120" role="img" aria-label={title || k} preserveAspectRatio="xMidYMid meet">
      <ellipse cx="60" cy="110" rx="30" ry="4" fill="#15171c" opacity=".12" />
      {art}
    </svg>
  );
}

// One product in a grid. Shared by the shop, the dashboard and the home rows.
export function ProductCard({ p, located }) {
  return (
    <Link to={`/store/${p.club.slug}/p/${p.id}`} className="pcard">
      <div className="pimg" data-sport={p.sport}>
        {p.image ? <img className="shot" src={assetUrl(p.image)} alt={`${p.brand || ''} ${p.name}`.trim()} loading="lazy" /> : <Gear product={p} />}
        {p.sale && <span className="sale-tag">{p.sale}</span>}
        <span className="tag">{p.inStock <= 3 ? `Only ${p.inStock} left` : p.allowStringing ? 'Stringing available' : p.level || p.sport}</span>
      </div>
      <span className="muted small">{p.brand} · {p.category}</span>
      <strong style={{ fontWeight: 600 }}>{p.name}</strong>
      <span style={{ fontWeight: 600 }}>{money(p.fromCents, p.currency)}</span>
      <span className="small muted">{p.clubCount > 1 ? `Available at ${p.clubCount} clubs` : `${p.club.name} · ${p.club.city}`}{p.distanceMi != null ? ` · ${dist(p.distanceMi, p.club.country, p.distanceMi < 10 ? 1 : 0)}` : ''}</span>
      {located && <span className={'ship-badge' + (p.sameDay ? ' fast' : '')}>{p.sameDay ? '⚡ Same-day delivery · Free pickup' : 'Free pickup'}</span>}
    </Link>
  );
}

// Decorative hero cluster.
export function HeroArt() {
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="ha ha1" data-sport="Badminton"><Gear kind="badminton" /></div>
      <div className="ha ha2" data-sport="Table Tennis"><Gear kind="ttbat" /></div>
      <div className="ha ha3" data-sport="Padel"><Gear kind="padel" /></div>
      <div className="ha ha4" data-sport="Basketball"><Gear kind="basketball" /></div>
      <div className="ha ha5" data-sport="Pickleball"><Gear kind="paddle" /></div>
    </div>
  );
}
