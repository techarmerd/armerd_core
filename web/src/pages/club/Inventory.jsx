import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { assetUrl } from '../../api.js';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useMarketplace } from '../../marketplace.jsx';
import { useApi, Loading, ErrorBox, Pill, Empty, Modal, Field, useAction, useToast } from '../../components/ui.jsx';
import VenueAvailability from '../../components/VenueAvailability.jsx';
import { money, SPORTS } from '../../format.js';

export default function Inventory() {
  const { club, base } = useClub();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [sport, setSport] = useState('');
  const [category, setCategory] = useState('');
  const [locationId, setLocationId] = useState('');
  const [q, setQ] = useState('');
  const [low, setLow] = useState(params.get('low') === '1');
  const isOwner = club.role === 'OWNER';
  const locs = club.locations || [];
  const hasMultiVenues = isOwner && locs.length > 1;
  const qs = new URLSearchParams({
    ...(sport && { sport }),
    ...(category && { category }),
    ...(hasMultiVenues && locationId && { locationId }),
    ...(q && { q }),
    ...(low && { low: '1' })
  }).toString();
  const { data, error } = useApi(`/clubs/${club.id}/products?${qs}`);
  const { data: clubCats, reload: reloadCats } = useApi(`/clubs/${club.id}/categories${sport ? '?sport=' + encodeURIComponent(sport) : ''}`);
  const [catModal, setCatModal] = useState(false);
  const [openAvail, setOpenAvail] = useState(null);
  const [toast, showToast] = useToast();
  const { modules: mods = {} } = useMarketplace();
  const showVenueCols = isOwner && hasMultiVenues && !locationId;
  const selectedLoc = hasMultiVenues && locationId ? locs.find((l) => l.id === locationId) : null;
  const catNames = [...new Set((clubCats || []).map((c) => c.name))];

  return (
    <>
      <div className="page-head">
        <div>
          <div className="sub">
            {!isOwner && club.myVenue
              ? `Showing inventory only for ${club.myVenue.name} (${club.myVenue.location})`
              : 'Stock is the sum of every movement: deliveries, sales, returns, counts and damage'}
          </div>
          <h1>Inventory</h1>
        </div>
        <div className="row"><button className="btn" onClick={() => setCatModal(true)}>Categories</button>{isOwner && <><Link className="btn" to={base + '/inventory/import'}>Import CSV</Link><Link className="btn" to={base + '/purchasing?new=1'}>Reorder from a vendor</Link></>}<Link className="btn" to={base + '/inventory/new'}>Add product</Link><Link className="btn primary" to={base + '/inventory/catalog'}>Add from catalogue</Link></div>
      </div>
      <div className="spread">
        <div className="chips">
          {['', ...(club.sports || [])].filter((s, i, a) => a.indexOf(s) === i).map((s) => (
            <button key={s || 'all'} className={'chip ' + (sport === s ? 'on' : '')} onClick={() => { setSport(s); setCategory(''); }}>{s || 'All sports'}</button>
          ))}
        </div>
        <div className="row">
          {hasMultiVenues && (
            <select aria-label="Venue" value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              <option value="">All venues</option>
              {locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          )}
          <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All subcategories</option>
            {catNames.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <label className="check"><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} />Low or out of stock</label>
          <input className="input" style={{ width: 240 }} type="search" aria-label="Search inventory" placeholder="Name, brand, model, SKU" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <ErrorBox error={error} />
      {isOwner && locs.length === 0 && (
        <div className="banner">
          No venues added yet. <Link to={base + '/team'}>Add a venue under Team &amp; settings</Link> before adding stock.
        </div>
      )}
      {!data ? <Loading /> : (
        <div className="card table-wrap">
          {data.length === 0 && <Empty>No products match. <Link to={base + '/inventory/catalog'}>Add items from the Armerd catalogue</Link> {isOwner && <>or <Link to={base + '/inventory/import'}>import your stock sheet</Link> </>}to get started.</Empty>}
          {data.length > 0 && (
            <table className="t">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th className="num">Variants</th>
                  {showVenueCols
                    ? <>{locs.map((l) => <th key={l.id} className="num">{l.name}</th>)}<th className="num">Total stock</th></>
                    : <th className="num">{selectedLoc ? selectedLoc.name : (isOwner && locs.length === 1 ? locs[0].name : 'In stock')}</th>}
                  <th className="num">In open orders</th>
                  <th className="num">Price</th>
                  <th>Channels</th>
                  <th>Status</th>
                </tr>
              </thead>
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
                      {showVenueCols ? (
                        <>
                          {locs.map((l) => <td key={l.id} className="num mono">{p.variants.reduce((s, v) => s + (v.stockByLocation?.[l.id] || 0), 0)}{unit}</td>)}
                          <td className="num mono"><strong>{p.totalStock}{unit}</strong></td>
                        </>
                      ) : (
                        <td className="num mono">{p.totalStock}{unit}</td>
                      )}
                      <td className="num mono">{p.openOnline}</td>
                      <td className="num">{unit ? '—' : lo === hi ? money(lo) : `${money(lo)}–${money(hi)}`}</td>
                      <td>{p.sellPos !== false && p.sellOnline ? <Pill tone="blue">POS · Online</Pill> : p.sellPos !== false ? <Pill>POS only</Pill> : p.sellOnline ? <Pill tone="blue">Online only</Pill> : <Pill>Hidden</Pill>}</td>
                      <td>
                        <div className="stack" style={{ gap: 4, alignItems: 'flex-start' }} onClick={(e) => { if (openAvail === p.id) e.stopPropagation(); }}>
                          {p.status === 'OUT' ? <Pill tone="dark">Out of stock</Pill> : p.status === 'LOW' ? <Pill tone="warn">Low</Pill> : <Pill>In stock</Pill>}
                          {p.status === 'OUT' && !showVenueCols && (
                            <>
                              <button
                                type="button"
                                className="linkbtn small"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenAvail((id) => (id === p.id ? null : p.id));
                                }}
                              >
                                Check availability
                              </button>
                              {openAvail === p.id && (
                                <VenueAvailability
                                  clubId={club.id}
                                  productId={p.id}
                                  excludeLocationId={isOwner ? (locationId || undefined) : undefined}
                                  compact
                                  onClose={() => setOpenAvail(null)}
                                />
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
      <CategoriesModal open={catModal} onClose={() => setCatModal(false)} onChanged={() => { reloadCats(); showToast('Categories updated'); }} />
      {toast}
    </>
  );
}

function CategoriesModal({ open, onClose, onChanged }) {
  const { club } = useClub();
  const capi = useClubApi();
  const act = useAction();
  const { data: allCats, reload } = useApi(open ? `/clubs/${club.id}/categories?active=all` : null);
  const { data: templates } = useApi(open ? '/clubs/templates' : null);
  const [f, setF] = useState({ sport: club.sports?.[0] || 'Badminton', name: '', templateId: '' });

  const createCat = () => act.run(async () => {
    await capi.post('/categories', { sport: f.sport, name: f.name, templateId: f.templateId || null });
    setF({ ...f, name: '' });
    await reload();
    onChanged?.();
  });
  const toggle = (c) => act.run(async () => {
    await capi.patch('/categories/' + c.id, { active: !c.active });
    await reload();
    onChanged?.();
  });

  const sportTpls = (templates || []).filter((t) => t.sport === f.sport);
  return (
    <Modal open={open} onClose={onClose} title="Venue equipment categories">
      <div className="stack" style={{ gap: 14, minWidth: 'min(580px, 86vw)' }}>
        <span className="muted small">Customize Level-2 subcategories for {club.name}. Add venue-specific categories or hide ones you don’t stock.</span>
        <div className="grid g3" style={{ gap: 8, alignItems: 'end' }}>
          <Field label="Sport"><select value={f.sport} onChange={(e) => setF({ ...f, sport: e.target.value, templateId: '' })}>{SPORTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Custom category name"><input value={f.name} placeholder="e.g. Junior Kits" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Spec fields from (optional)"><select value={f.templateId} onChange={(e) => setF({ ...f, templateId: e.target.value })}><option value="">No spec template</option>{sportTpls.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
        </div>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn primary small" disabled={act.busy || f.name.trim().length < 2} onClick={createCat}>Add subcategory</button>
        </div>
        <ErrorBox error={act.error} />
        <div className="stack" style={{ gap: 6, maxHeight: 320, overflowY: 'auto' }}>
          {!allCats ? <Loading /> : allCats.map((c) => (
            <div key={c.id} className="listrow" style={{ cursor: 'default', padding: '8px 10px', opacity: c.active ? 1 : 0.55 }}>
              <span className="stack" style={{ gap: 2 }}>
                <strong>{c.sport} · {c.name} {c.isCustom && <Pill tone="blue">Custom</Pill>}</strong>
                <span className="muted small">{c.productCount} product{c.productCount === 1 ? '' : 's'}{c.template ? ` · specs: ${c.template.name}` : ''}</span>
              </span>
              <button className="btn small" disabled={act.busy} onClick={() => toggle(c)}>{c.active ? 'Hide' : 'Enable'}</button>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
