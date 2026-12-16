import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useApi, Loading, ErrorBox, Empty, Pill, Modal, Field, useAction, useToast } from '../../components/ui.jsx';
import { Gear } from '../../components/Gear.jsx';
import { money, toCents, when, SPORTS, currencySymbol } from '../../format.js';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Pro', 'All levels'];
const PAGE = 30;

// Search Armerd's master catalogue, pick an item, enter your price and how many you have. It is
// then in your shop, and live to players as soon as there is stock.
export default function Catalog() {
  const { club, base } = useClub();
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [sport, setSport] = useState('');
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [pick, setPick] = useState(null);
  const [asking, setAsking] = useState(false);
  const requests = useApi(`/clubs/${club.id}/catalog-requests`);
  const [toast, showToast] = useToast();

  useEffect(() => { const t = setTimeout(() => { setDq(q); setLimit(PAGE); }, 250); return () => clearTimeout(t); }, [q]);
  const qs = new URLSearchParams({ limit: String(limit), ...(dq && { q: dq }), ...(sport && { sport }), ...(category && { category }), ...(level && { level }) }).toString();
  const { data, error, reload } = useApi(`/clubs/${club.id}/catalog?${qs}`);
  const sports = SPORTS.filter((s) => club.sports.includes(s));

  return (
    <>
      <div className="page-head">
        <div><div className="sub">Armerd already knows the standard items for every sport. Find yours, add your price and stock, and it’s live to players.</div><h1>Add from the Armerd catalogue</h1></div>
        <div className="row"><button className="btn" onClick={() => setAsking(true)}>Can’t find it? Ask Armerd to add it</button><Link className="btn" to={base + '/inventory/new'}>Add it yourself</Link><Link className="btn" to={base + '/inventory'}>Back to inventory</Link></div>
      </div>

      <input className="input" style={{ minHeight: 50, fontSize: 16 }} type="search" autoFocus aria-label="Search the catalogue" placeholder="Search by brand or product, e.g. “yonex astrox”, “joola perseus”, “mavis 350”" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="spread" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="chips">
          <button className={'chip ' + (sport === '' ? 'on' : '')} onClick={() => { setSport(''); setCategory(''); setLimit(PAGE); }}>All sports</button>
          {SPORTS.map((s) => <button key={s} className={'chip ' + (sport === s ? 'on' : '')} onClick={() => { setSport(s); setCategory(''); setLimit(PAGE); }}>{s}{sports.includes(s) ? '' : ' +'}</button>)}
        </div>
        <div className="row">
          <select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setLimit(PAGE); }}>
            <option value="">All categories</option>
            {(data?.categories || []).map((c) => <option key={c}>{c}</option>)}
          </select>
          <select aria-label="Skill level" value={level} onChange={(e) => { setLevel(e.target.value); setLimit(PAGE); }}>
            <option value="">Any level</option>
            {LEVELS.map((l) => <option key={l}>{l}</option>)}
          </select>
        </div>
      </div>

      <ErrorBox error={error} />
      {!data ? <Loading what="Searching the catalogue" /> : (
        <section className="card">
          <div className="card-head"><strong>{data.total.toLocaleString()} items</strong><span className="muted small">Sizes, weights and grips come pre-filled</span></div>
          {data.items.length === 0 && <Empty>Nothing matches. Try fewer words, <button type="button" className="linkbtn" onClick={() => setAsking(true)}>ask Armerd to add it</button>, or <Link to={base + '/inventory/new'}>add it yourself</Link>.</Empty>}
          {data.items.map((i) => (
            <div key={i.id} className="catrow" data-sport={i.sport}>
              <div className="cat-thumb"><Gear product={i} /></div>
              <div className="stack" style={{ gap: 2, flex: 1, minWidth: 0 }}>
                <strong>{i.brand} {i.name}</strong>
                <span className="muted small">{i.sport} · {i.category}{i.variants.length > 1 ? ` · ${i.variants.length} options` : ''}</span>
              </div>
              {i.level && <Pill>{i.level}</Pill>}
              <span className="muted" style={{ minWidth: 70, textAlign: 'right' }}>~{money(i.suggestedCents)}</span>
              {i.productId
                ? <Link className="btn small" to={base + '/inventory/' + i.productId}>In your shop · update stock</Link>
                : <button className="btn primary small" onClick={() => setPick(i)}>Add to my shop</button>}
            </div>
          ))}
          {data.items.length < data.total && <div style={{ padding: 14 }}><button className="btn block" onClick={() => setLimit((n) => n + PAGE)}>Show more ({data.total - data.items.length} left)</button></div>}
        </section>
      )}

      {requests.data?.length > 0 && (
        <section className="card">
          <div className="card-head"><h2>Your catalogue requests</h2><span className="muted small">Armerd reviews these and tells you</span></div>
          {requests.data.slice(0, 6).map((r) => (
            <div key={r.id} className="listrow" style={{ cursor: 'default' }}>
              <span className="stack" style={{ gap: 2 }}><strong>{r.brand} {r.name}</strong><span className="muted small">{r.sport} · {r.category} · asked {when(r.createdAt)}{r.adminNote ? ' · Armerd: ' + r.adminNote : ''}</span></span>
              {r.status === 'APPROVED' ? <Pill tone="lime">Added to the catalogue</Pill> : r.status === 'REJECTED' ? <Pill tone="warn">Not added</Pill> : <Pill>Waiting for Armerd</Pill>}
            </div>
          ))}
        </section>
      )}
      <RequestModal open={asking} defaultQuery={q} onClose={() => setAsking(false)} onDone={() => { setAsking(false); requests.reload(); showToast('Request sent to Armerd'); }} />
      <AddModal item={pick} onClose={() => setPick(null)} onAdded={(name) => { setPick(null); reload(); showToast(`${name} is in your shop. It’s live to players once stock is in.`); }} />
      {toast}
    </>
  );
}

// Price + stock for each variant. A size only goes into your shop if you enter a quantity for it.
function AddModal({ item, onClose, onAdded }) {
  const { club } = useClub();
  const api = useClubApi();
  const act = useAction();
  const [rows, setRows] = useState([]);
  const [cost, setCost] = useState('');
  const [pos, setPos] = useState(true);
  const [online, setOnline] = useState(true);
  const defLocId = club.locations?.find((l) => l.isDefault)?.id || club.locations?.[0]?.id || '';
  const [locationId, setLocationId] = useState(defLocId);
  const hasOwnerVenues = club.role === 'OWNER' && (club.locations?.length || 0) >= 1;
  useEffect(() => {
    if (item) {
      const defPrice = club.currency === 'INR' ? (item.suggestedCents / 100).toFixed(2) : '';
      setRows(item.variants.map((v) => ({ price: defPrice, qty: '', options: v.options })));
      setCost(''); setPos(true); setOnline(true); setLocationId(defLocId); act.setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);
  if (!item) return <Modal open={false} onClose={onClose} title="" />;

  const set = (i, patch) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const chosen = rows.map((r, index) => ({ ...r, index })).filter((r) => Number(r.qty) > 0);
  const pricesValid = chosen.every((r) => Number(r.price) > 0);
  const setAllPrices = (v) => setRows((rs) => rs.map((r) => ({ ...r, price: v })));
  const submit = () => act.run(async () => {
    const res = await api.post(`/catalog/${item.id}/add`, {
      sellPos: pos,
      sellOnline: online,
      ...(hasOwnerVenues && (locationId || defLocId) && { locationId: locationId || defLocId }),
      variants: chosen.map((r) => ({ index: r.index, priceCents: toCents(r.price), qty: Math.floor(Number(r.qty)), ...(cost !== '' && { costCents: toCents(cost) }) }))
    });
    onAdded(`${item.brand} ${item.name}`, res);
  });
  const label = (o) => Object.values(o || {}).join(' · ') || 'Standard';
  const specs = Object.entries(item.attributes || {}).filter(([, v]) => v);

  return (
    <Modal open onClose={onClose} title={`${item.brand} ${item.name}`}>
      <div className="stack" style={{ gap: 14 }}>
        <span className="muted small">{item.sport} · {item.category}{item.level ? ` · ${item.level}` : ''}. Enter how many you have of each option. Options you leave empty aren’t added.</span>
        {specs.length > 0 && <div className="chips">{specs.map(([k, v]) => <Pill key={k}>{k.replace(/([A-Z])/g, ' $1')}: {v}</Pill>)}</div>}
        <div className="table-wrap">
          <table className="t">
            <thead><tr><th>Option</th><th className="num">Your price ({currencySymbol(club.currency)})</th><th className="num">In stock</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{label(r.options)}</td>
                  <td className="num"><input className="input" style={{ width: 90, textAlign: 'right' }} inputMode="decimal" aria-label={`Price for ${label(r.options)}`} placeholder={club.currency} value={r.price} onChange={(e) => set(i, { price: e.target.value })} /></td>
                  <td className="num"><input className="input" style={{ width: 80, textAlign: 'right' }} inputMode="numeric" aria-label={`Quantity for ${label(r.options)}`} placeholder="0" value={r.qty} onChange={(e) => set(i, { qty: e.target.value.replace(/[^0-9]/g, '') })} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          {rows.length > 1 && <label className="small">Same price for all ({currencySymbol(club.currency)}) <input className="input" style={{ width: 90, marginLeft: 6 }} inputMode="decimal" placeholder={rows[0]?.price} onChange={(e) => setAllPrices(e.target.value)} /></label>}
          <label className="small">Your cost each, optional ({currencySymbol(club.currency)}) <input className="input" style={{ width: 90, marginLeft: 6 }} inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} /></label>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          {hasOwnerVenues ? (
            <label className="small">Add opening stock to venue
              <select className="input" style={{ width: 'auto', marginLeft: 8 }} value={locationId || defLocId} onChange={(e) => setLocationId(e.target.value)}>
                {club.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </label>
          ) : club.role === 'OWNER' && (
            <span className="small muted">Add a venue under Team &amp; settings before adding opening stock.</span>
          )}
          <label className="check"><input type="checkbox" checked={pos} onChange={(e) => setPos(e.target.checked)} />Sell in store (Point of Sale)</label>
          <label className="check"><input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} />Sell online to players near the club (pickup and same-day delivery)</label>
        </div>
        <ErrorBox error={act.error} />
        {club.currency !== 'INR' && <span className="small muted">Suggested INR reference: {money(item.suggestedCents, 'INR')} · enter your price in {club.currency}.</span>}
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={act.busy || chosen.length === 0 || !pricesValid} onClick={submit}>
            {chosen.length === 0 ? 'Enter a quantity to add' : !pricesValid ? `Enter price in ${club.currency}` : `Add ${chosen.length} option${chosen.length === 1 ? '' : 's'} · ${chosen.reduce((s, r) => s + Number(r.qty), 0)} in stock`}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// Ask Armerd to add an item that isn't in the master catalogue yet.
function RequestModal({ open, defaultQuery, onClose, onDone }) {
  const api = useClubApi();
  const { club } = useClub();
  const act = useAction();
  const [f, setF] = useState({ brand: '', name: '', sport: '', category: '', notes: '' });
  useEffect(() => { if (open) { setF({ brand: '', name: defaultQuery || '', sport: club.sports[0] || 'Badminton', category: '', notes: '' }); act.setError(null); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [open]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open={open} onClose={onClose} title="Ask Armerd to add an item">
      <div className="stack" style={{ gap: 12 }}>
        <span className="muted small">Tell us what’s missing. Armerd adds standard items for every club, and we’ll let you know when it’s ready to add to your shop.</span>
        <div className="grid g2" style={{ gap: 12 }}>
          <Field label="Brand"><input value={f.brand} onChange={set('brand')} /></Field>
          <Field label="Product name"><input value={f.name} onChange={set('name')} /></Field>
          <Field label="Sport"><select value={f.sport} onChange={set('sport')}>{SPORTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Category" hint="e.g. Rackets, Paddles, Shuttlecocks, Shoes"><input value={f.category} onChange={set('category')} /></Field>
        </div>
        <Field label="Anything else? (optional)"><input value={f.notes} onChange={set('notes')} placeholder="Sizes, colours, a link…" /></Field>
        <ErrorBox error={act.error} />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={act.busy || !f.brand || !f.name || !f.category} onClick={() => act.run(async () => { await api.post('/catalog-requests', { ...f, notes: f.notes || undefined }); onDone(); })}>Send request</button>
        </div>
      </div>
    </Modal>
  );
}
