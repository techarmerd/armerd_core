import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { assetUrl } from '../../api.js';
import { useClub } from '../../components/Layouts.jsx';
import { useApi, Loading, ErrorBox, Pill, Empty } from '../../components/ui.jsx';
import { money } from '../../format.js';

export default function Inventory() {
  const { club, base } = useClub();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [sport, setSport] = useState('');
  const [q, setQ] = useState('');
  const [low, setLow] = useState(params.get('low') === '1');
  const qs = new URLSearchParams({ ...(sport && { sport }), ...(q && { q }), ...(low && { low: '1' }) }).toString();
  const { data, error } = useApi(`/clubs/${club.id}/products?${qs}`);
  const locs = club.locations;

  return (
    <>
      <div className="page-head">
        <div><div className="sub">Stock is the sum of every movement: deliveries, sales, returns, counts and damage</div><h1>Inventory</h1></div>
        <div className="row">{club.role === 'OWNER' && <><Link className="btn" to={base + '/inventory/import'}>Import CSV</Link><Link className="btn" to={base + '/purchasing?new=1'}>Reorder from a vendor</Link></>}<Link className="btn" to={base + '/inventory/new'}>Add product</Link><Link className="btn primary" to={base + '/inventory/catalog'}>Add from catalogue</Link></div>
      </div>
      <div className="spread">
        <div className="chips">
          {['', ...club.sports, 'Basketball'].filter((s, i, a) => a.indexOf(s) === i).map((s) => (
            <button key={s || 'all'} className={'chip ' + (sport === s ? 'on' : '')} onClick={() => setSport(s)}>{s || 'All sports'}</button>
          ))}
        </div>
        <div className="row">
          <label className="check"><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} />Low or out of stock</label>
          <input className="input" style={{ width: 260 }} type="search" aria-label="Search inventory" placeholder="Name, brand, SKU or barcode" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <ErrorBox error={error} />
      {!data ? <Loading /> : (
        <div className="card table-wrap">
          {data.length === 0 && <Empty>No products match. <Link to={base + '/inventory/catalog'}>Add items from the Armerd catalogue</Link> {club.role === 'OWNER' && <>or <Link to={base + '/inventory/import'}>import your stock sheet</Link> </>}to get started.</Empty>}
          {data.length > 0 && (
            <table className="t">
              <thead><tr><th>Product</th><th>Category</th><th className="num">Variants</th>{locs.map((l) => <th key={l.id} className="num">{l.name}</th>)}<th className="num">In open orders</th><th className="num">Price</th><th>Online</th><th>Status</th></tr></thead>
              <tbody>
                {data.map((p) => {
                  const prices = p.variants.map((v) => v.priceCents);
                  const lo = Math.min(...prices), hi = Math.max(...prices);
                  const unit = p.variants[0]?.unit === 'm' ? ' m' : '';
                  return (
                    <tr key={p.id} className="clickable" onClick={() => nav(base + '/inventory/' + p.id)}>
                      <td><span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>{p.images?.[0] && <img className="inv-thumb" src={assetUrl(p.images[0].url)} alt="" loading="lazy" />}<Link to={base + '/inventory/' + p.id} style={{ color: 'var(--ink)', textDecoration: 'none', fontWeight: 500 }}>{p.brand ? p.brand + ' ' : ''}{p.name}</Link></span><div className="mono small muted">{p.variants[0]?.sku}{p.variants.length > 1 ? ' +' + (p.variants.length - 1) : ''}</div></td>
                      <td className="muted">{p.sport} · {p.category}</td>
                      <td className="num">{p.variants.length}</td>
                      {locs.map((l) => <td key={l.id} className="num mono">{p.variants.reduce((s, v) => s + (v.stockByLocation[l.id] || 0), 0)}{unit}</td>)}
                      <td className="num mono">{p.openOnline}</td>
                      <td className="num">{unit ? '—' : lo === hi ? money(lo) : `${money(lo)}–${money(hi)}`}</td>
                      <td>{p.sellOnline ? <Pill tone="blue">Listed</Pill> : <Pill>In store only</Pill>}</td>
                      <td>{p.status === 'OUT' ? <Pill tone="dark">Out of stock</Pill> : p.status === 'LOW' ? <Pill tone="warn">Low</Pill> : <Pill>In stock</Pill>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
