import { Link } from 'react-router-dom';
import { assetUrl } from '../../api.js';
import { useClub } from '../../components/Layouts.jsx';
import { useMarketplace } from '../../marketplace.jsx';
import { useApi, Loading, ErrorBox, Kpi, StatusPill, Pill, Empty, LockIcon } from '../../components/ui.jsx';
import { money, optText, when } from '../../format.js';

const SERIES = [['POS', 'var(--ink)', 'In store'], ['ONLINE', 'var(--blue)', 'Online'], ['ACCOUNT', 'var(--accent-edge)', 'Member account']];

function SalesChart({ days }) {
  const max = Math.max(1, ...days.map((d) => d.POS + d.ONLINE + d.ACCOUNT));
  const H = 160;
  return (
    <svg viewBox={`0 0 ${days.length * 90} ${H + 28}`} width="100%" height={H + 28} role="img" aria-label="Sales by channel for the last 7 days">
      {days.map((d, i) => {
        let y = H;
        return (
          <g key={d.date}>
            {SERIES.map(([k, color]) => {
              const h = (d[k] / max) * (H - 10);
              y -= h;
              return h > 0 ? <rect key={k} x={i * 90 + 17} y={y} width={56} height={h} fill={color}><title>{k} {money(d[k])}</title></rect> : null;
            })}
            <text x={i * 90 + 45} y={H + 20} textAnchor="middle" fontSize="12" fill="var(--muted)">{d.day}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function Dashboard() {
  const { club, base } = useClub();
  const { modules: mods = {} } = useMarketplace();
  const { data, error } = useApi('/clubs/' + club.id + '/dashboard');
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const s = data.stringing;

  return (
    <>
      <div className="page-head">
        <div><div className="sub">{new Date().toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1>Overview</h1></div>
        <div className="row"><Link className="btn" to={base + '/inventory/import'}>Import inventory</Link><Link className="btn primary" to={base + '/pos'}>Open POS</Link></div>
      </div>
      <div className={'grid ' + (club.role === 'OWNER' ? 'g5' : 'g4')}>
        <Kpi label="Sales today" value={money(data.today.total)} note={`In store ${money(data.today.POS)} · Online ${money(data.today.ONLINE)} · Account ${money(data.today.ACCOUNT)}`} />
        <Kpi label="Online orders to fulfil" value={data.openOnline} note={mods.orders ? <Link to={base + '/orders'}>Open orders</Link> : 'Orders locked'} />
        <Kpi label="Stringing queue" value={(s.RECEIVED || 0) + (s.IN_PROGRESS || 0) + (s.READY || 0)} note={`${s.READY || 0} ready for pickup`} />
        <Kpi label="Low stock variants" value={data.lowStockCount} note={data.returnsOpen ? `${data.returnsOpen} returns to handle` : 'At or below reorder point'} />
        {club.role === 'OWNER' && (
          <Kpi label="Total venues" value={data.venueCount ?? 0} note={<Link to={base + '/team'}>Manage venues</Link>} />
        )}
      </div>
      {club.role !== 'OWNER' && club.myVenue && (() => {
        const v = club.myVenue;
        const spec = v.resolved || v;
        return (
          <section className="card pad stack">
            <div className="spread" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div className="stack" style={{ gap: 2 }}>
                <h2>{v.name}</h2>
                <span className="muted small">{v.location}</span>
              </div>
              <Pill tone="blue">Assigned venue details</Pill>
            </div>
            <div className="grid g3" style={{ gap: 12 }}>
              <div className="stack" style={{ gap: 2 }}><span className="muted small">City</span><strong>{spec.city || 'Not set'}</strong></div>
              <div className="stack" style={{ gap: 2 }}><span className="muted small">Street address</span><strong>{spec.addressLine || 'Not set'}</strong></div>
              <div className="stack" style={{ gap: 2 }}><span className="muted small">Shop phone</span><strong>{spec.phone || 'Not set'}</strong></div>
              <div className="stack" style={{ gap: 2 }}><span className="muted small">Sales tax %</span><strong>{((spec.taxRateBps ?? club.taxRateBps) / 100).toFixed(2)}%</strong></div>
              <div className="stack" style={{ gap: 2 }}><span className="muted small">Return window</span><strong>{spec.returnWindowDays ?? club.returnWindowDays} days</strong></div>
              <div className="stack" style={{ gap: 2 }}><span className="muted small">Flat shipping fee</span><strong>{money(spec.shipFeeCents ?? club.shipFeeCents)}</strong></div>
              <div className="stack" style={{ gap: 2 }}>
                <span className="muted small">Map coordinates</span>
                <strong>{spec.lat != null && spec.lng != null ? <a href={`https://www.google.com/maps?q=${spec.lat},${spec.lng}`} target="_blank" rel="noreferrer" className="mono small">{spec.lat.toFixed(5)}, {spec.lng.toFixed(5)}</a> : 'Not set'}</strong>
              </div>
              <div className="stack" style={{ gap: 2 }}><span className="muted small">Opening hours</span><span style={{ whiteSpace: 'pre-line', fontSize: 14 }}>{spec.hours || 'Not set'}</span></div>
              <div className="stack" style={{ gap: 4 }}>
                <span className="muted small">UPI QR scanner</span>
                {spec.upiQrUrl ? (
                  <span className="row" style={{ gap: 8 }}>
                    <img src={assetUrl(spec.upiQrUrl)} alt={`${v.name} UPI QR`} style={{ width: 44, height: 44, objectFit: 'contain', borderRadius: 6, border: '1px solid var(--line)', background: '#fff', padding: 2 }} />
                    <Pill tone="blue">Ready on POS</Pill>
                  </span>
                ) : <span className="muted small">Not uploaded</span>}
              </div>
            </div>
            <div className="stack" style={{ gap: 6 }}>
              <span className="muted small">Sports</span>
              <div className="chips">{(spec.sports?.length ? spec.sports : club.sports || []).map((sp) => <Pill key={sp}>{sp}</Pill>)}</div>
            </div>
          </section>
        );
      })()}
      <div className="split split-16">
        <div className="card pad stack">
          <div className="spread"><h2>Sales by channel · 7 days</h2>
            <div className="row small muted">{SERIES.map(([k, c, label]) => <span key={k} className="row" style={{ gap: 6 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: c }} />{label}</span>)}</div>
          </div>
          <SalesChart days={data.days} />
        </div>
        <div className="card">
          <div className="card-head"><h2>Low stock</h2><span className="row" style={{ gap: 12 }}>{club.role === 'OWNER' && <Link className="small" to={base + '/purchasing?new=1'}>Reorder</Link>}<Link className="small" to={base + '/inventory?low=1'}>See all</Link></span></div>
          {data.lowStock.length === 0 && <Empty>Nothing below its reorder point.</Empty>}
          {data.lowStock.map((v) => (
            <Link key={v.id} to={base + '/inventory/' + v.productId} className="listrow" style={{ textDecoration: 'none' }}>
              <span className="stack" style={{ gap: 2 }}><strong style={{ fontWeight: 500 }}>{v.name}</strong><span className="muted small">{optText(v.options) || v.sku}</span></span>
              <Pill tone="warn">{v.stock} {v.unit === 'm' ? 'm' : 'left'}</Pill>
            </Link>
          ))}
        </div>
      </div>
      <div className="card">
        <div className="card-head">
          <h2>Recent orders</h2>
          {mods.orders
            ? <Link className="small" to={base + '/orders'}>All orders</Link>
            : <button type="button" className="linkbtn small locked-link" disabled title="Locked by Armerd admin"><LockIcon size={13} />All orders</button>}
        </div>
        <div className={!mods.orders ? 'locked-section' : undefined}>
          <div className={!mods.orders ? 'table-wrap locked-blur' : 'table-wrap'} aria-hidden={!mods.orders || undefined}>
            <table className="t">
              <thead><tr><th>Order</th><th>Channel</th><th>Customer</th><th>Items</th><th className="num">Total</th><th>Status</th><th>When</th></tr></thead>
              <tbody>
                {data.recent.map((o) => (
                  <tr key={o.id}>
                    <td className="mono">{o.number}</td>
                    <td><Pill tone={o.channel === 'POS' ? 'dark' : 'blue'}>{o.channel === 'POS' ? 'In store' : 'Online'}</Pill>{o.paymentMethod === 'ACCOUNT' && <> <Pill tone="lime">Account</Pill></>}</td>
                    <td>{o.customerName}</td>
                    <td className="muted">{o.lines.map((l) => l.name).join(', ')}</td>
                    <td className="num">{money(o.totalCents)}</td>
                    <td><StatusPill status={o.status} label={o.statusLabel} /></td>
                    <td className="muted small">{when(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!mods.orders && (
            <div className="locked-overlay" role="status" aria-label="Recent orders locked">
              <div className="locked-badge">
                <span className="locked-icon"><LockIcon size={20} /></span>
                <strong>Orders &amp; fulfilment locked</strong>
                <span className="muted small">Unlock Orders &amp; fulfilment from Armerd admin to view recent orders.</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
