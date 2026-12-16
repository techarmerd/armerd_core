import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useClub } from '../../components/Layouts.jsx';
import { SPORTS } from '../../format.js';
import { useClubApi } from '../../clubApi.js';
import { ErrorBox, useAction, useApi, parseCSV } from '../../components/ui.jsx';

const FIELDS = [
  ['name', 'Product name', true, ['name', 'item', 'product', 'product name', 'item name', 'title', 'description']],
  ['brand', 'Brand', false, ['brand', 'make', 'manufacturer']],
  ['sport', 'Sport', true, ['sport']],
  ['category', 'Category', true, ['category', 'cat', 'type', 'department', 'subcategory', 'sub-category']],
  ['sku', 'SKU', true, ['sku', 'code', 'item code', 'product code']],
  ['barcode', 'Barcode', false, ['barcode', 'upc', 'ean', 'gtin']],
  ['option1', 'Option 1 value (size, weight…)', false, ['size', 'weight', 'gauge', 'option', 'option1', 'variant']],
  ['option2', 'Option 2 value (grip, colour…)', false, ['grip', 'gripsize', 'grip size', 'pack', 'color', 'colour', 'option2']],
  ['location', 'Venue / location (optional)', false, ['venue', 'location', 'branch', 'store']],
  ['price', 'Retail price', true, ['price', 'retail', 'retail price', 'selling price', 'unit price', 'mrp', 'sell', 'rrp']],
  ['cost', 'Cost price', false, ['cost', 'cost price', 'buy', 'wholesale', 'unit cost']],
  ['qty', 'Quantity on hand', false, ['qty', 'quantity', 'stock', 'stock qty', 'opening stock', 'on hand', 'onhand', 'count']]
];

const TEMPLATE = 'name,brand,sport,category,sku,barcode,weight,gripSize,price,cost,qty\nAstrox 88D Pro,Yonex,Badminton,Rackets,YX-AX88D-4U-G5,,4U,G5,18900,11500,3\n';

function parseMoney(raw) {
  const s = String(raw || '').trim();
  if (!s) return { value: '0', valid: true };
  const cleaned = s.replace(/,/g, '').replace(/[^0-9.-]/g, '');
  const n = Number(cleaned);
  if (!cleaned || !Number.isFinite(n) || n < 0) return { value: '0', valid: false };
  return { value: String(n), valid: true };
}

function parseQty(raw) {
  const s = String(raw || '').trim();
  if (!s) return { value: 0, valid: true };
  const cleaned = s.replace(/,/g, '').replace(/[^0-9.-]/g, '');
  const n = Number(cleaned);
  if (!cleaned || !Number.isFinite(n) || n < 0) return { value: 0, valid: false };
  return { value: Math.round(n), valid: true };
}

export default function Import() {
  const { club, base, reloadClub } = useClub();
  const capi = useClubApi();
  const locs = club.locations || [];
  const defLocId = locs.find((l) => l.isDefault)?.id || locs[0]?.id || '';
  const hasOwnerVenues = club.role === 'OWNER' && locs.length >= 1;
  const [locationId, setLocationId] = useState(defLocId);
  const [file, setFile] = useState(null);
  const [map, setMap] = useState({});
  const [opt, setOpt] = useState({ option1Name: 'weight', option2Name: 'gripSize', defaultSport: club.sports[0] || 'Badminton', defaultCategory: 'Accessories' });
  const { data: clubCats } = useApi(`/clubs/${club.id}/categories?sport=${encodeURIComponent(opt.defaultSport)}`);
  const [result, setResult] = useState(null);
  const act = useAction();

  const load = async (f) => {
    act.setError(null);
    setResult(null);
    try {
      const parsed = parseCSV(await f.text());
      if (!parsed.headers.length || !parsed.rows.length) {
        setFile(null);
        act.setError('That CSV file has no data rows. Check the file and try again.');
        return;
      }
      const guess = {};
      for (const [key, , , words] of FIELDS) {
        const i = parsed.headers.findIndex((h) => words.includes(h.trim().toLowerCase()));
        if (i >= 0) guess[key] = i;
      }
      setOpt((o) => ({
        ...o,
        option1Name: guess.option1 != null ? parsed.headers[guess.option1].trim().toLowerCase() : 'weight',
        option2Name: guess.option2 != null ? parsed.headers[guess.option2].trim().toLowerCase() : 'gripSize'
      }));
      setFile({ name: f.name, ...parsed });
      setMap(guess);
    } catch {
      setFile(null);
      act.setError('Could not read that CSV file. Export as standard comma-separated CSV and try again.');
    }
  };

  const cell = (row, key) => (map[key] != null ? (row[map[key]] || '').trim() : '');
  const seenSkus = new Set();
  const rows = (file?.rows || []).map((r) => {
    const sku = cell(r, 'sku');
    const name = cell(r, 'name');
    const duplicateInCsv = !!sku && seenSkus.has(sku);
    if (sku) seenSkus.add(sku);
    const price = parseMoney(cell(r, 'price'));
    const costRaw = cell(r, 'cost');
    const cost = costRaw ? parseMoney(costRaw) : { value: undefined, valid: true };
    const qty = parseQty(cell(r, 'qty'));
    const loc = cell(r, 'location');
    return {
      name,
      brand: cell(r, 'brand'),
      sport: cell(r, 'sport') || opt.defaultSport,
      category: cell(r, 'category') || opt.defaultCategory,
      sku,
      barcode: cell(r, 'barcode') || undefined,
      option1Name: opt.option1Name,
      option1: cell(r, 'option1'),
      option2Name: opt.option2Name,
      option2: cell(r, 'option2'),
      ...(loc && { location: loc }),
      price: price.value,
      cost: cost.value,
      qty: qty.value,
      _badMissing: !name || !sku,
      _dup: duplicateInCsv,
      _badNum: !price.valid || !cost.valid || !qty.valid
    };
  });

  const validRows = rows.filter((r) => !r._badMissing && !r._badNum);
  const badMissing = rows.filter((r) => r._badMissing).length;
  const badNum = rows.filter((r) => !r._badMissing && r._badNum).length;
  const dupCount = rows.filter((r) => !r._badMissing && r._dup).length;
  const missingRequired = FIELDS.filter(([k, , req]) => req && map[k] == null && !['sport', 'category'].includes(k)).map(([, l]) => l);
  const catChoices = [...new Set([...(clubCats || []).map((c) => c.name), opt.defaultCategory])];

  const submit = () => act.run(async () => {
    const payloadRows = validRows.map(({ _badMissing, _dup, _badNum, ...rest }) => rest);
    const r = await capi.post('/products/import', {
      ...(hasOwnerVenues && (locationId || defLocId) && { locationId: locationId || defLocId }),
      rows: payloadRows
    });
    setResult(r);
    reloadClub();
  });

  const downloadTemplate = () => {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'armerd-inventory-template.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="page-head">
        <div><Link to={base + '/inventory'} className="small">Inventory</Link><h1>Import inventory</h1></div>
        <button type="button" className="btn" onClick={downloadTemplate}>Download template</button>
      </div>
      <div className="card pad stack">
        <h2>1. Choose your stock sheet</h2>
        <p className="muted">Export your current spreadsheet as CSV. One row per size or variant; rows with the same brand and name become one product.</p>
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="CSV file"
          onClick={(e) => { e.currentTarget.value = ''; }}
          onChange={(e) => e.target.files?.[0] && load(e.target.files[0])}
        />
        {!file && <ErrorBox error={act.error} />}
      </div>
      {file && (
        <div className="card pad stack">
          <div className="spread"><h2>2. Match your columns</h2><span className="muted small">{file.name} · {file.rows.length} rows</span></div>
          <div className="grid g3" style={{ gap: 12 }}>
            {FIELDS.map(([key, label, req]) => (
              <label key={key} className="field">{label}{req && ' *'}
                <select value={map[key] ?? ''} onChange={(e) => setMap({ ...map, [key]: e.target.value === '' ? undefined : Number(e.target.value) })}>
                  <option value="">
                    {key === 'sport'
                      ? `Use "${opt.defaultSport}"`
                      : key === 'category'
                        ? `Use "${opt.defaultCategory}"`
                        : key === 'location'
                          ? 'Use selected venue below'
                          : 'Not in my sheet'}
                  </option>
                  {file.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                </select>
              </label>
            ))}
            <label className="field">Option 1 is called<input value={opt.option1Name} onChange={(e) => setOpt({ ...opt, option1Name: e.target.value.toLowerCase() })} /></label>
            <label className="field">Option 2 is called<input value={opt.option2Name} onChange={(e) => setOpt({ ...opt, option2Name: e.target.value.toLowerCase() })} /></label>
            <label className="field">Default sport
              <select value={opt.defaultSport} onChange={(e) => setOpt({ ...opt, defaultSport: e.target.value })}>
                {SPORTS.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <label className="field">Default subcategory
              <select value={opt.defaultCategory} onChange={(e) => setOpt({ ...opt, defaultCategory: e.target.value })}>
                {catChoices.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            {hasOwnerVenues && (
              <label className="field">Add opening stock to venue
                <select value={locationId || defLocId} onChange={(e) => setLocationId(e.target.value)}>
                  {locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
            )}
          </div>
          <h2>3. Check the first rows</h2>
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>Name</th><th>Brand</th><th>Sport</th><th>Category</th><th>SKU</th><th>{opt.option1Name || 'Option 1'}</th><th>{opt.option2Name || 'Option 2'}</th><th className="num">Price</th><th className="num">Qty</th></tr></thead>
              <tbody>{rows.slice(0, 8).map((r, i) => <tr key={i}><td>{r.name || <span className="pill warn">missing</span>}</td><td>{r.brand}</td><td>{r.sport}</td><td>{r.category}</td><td className="mono">{r.sku || <span className="pill warn">missing</span>}{r._dup && <span className="pill warn" style={{ marginLeft: 6 }}>duplicate SKU</span>}</td><td>{r.option1}</td><td>{r.option2}</td><td className="num">{r._badNum ? <span className="pill warn">invalid</span> : r.price}</td><td className="num">{r._badNum ? <span className="pill warn">invalid</span> : r.qty}</td></tr>)}</tbody>
            </table>
          </div>
          {missingRequired.length > 0 && <div className="error">Match these columns first: {missingRequired.join(', ')}</div>}
          {badMissing > 0 && <div className="banner">{badMissing} rows without a name or SKU will be skipped.</div>}
          {badNum > 0 && <div className="banner">{badNum} rows with an invalid price, cost, or quantity will be skipped.</div>}
          {dupCount > 0 && <div className="banner">{dupCount} rows share a duplicate SKU in this sheet; only the first occurrence of each SKU will be imported.</div>}
          <ErrorBox error={act.error} />
          {result
            ? <div className="banner info">Imported {result.created} products with {result.variants} variants.{result.skipped ? ` ${result.skipped} rows skipped because the SKU already exists.` : ''} <Link to={base + '/inventory'}>View inventory</Link></div>
            : <button type="button" className="btn accent big" disabled={act.busy || missingRequired.length > 0 || validRows.length === 0} onClick={submit}>{act.busy ? 'Importing…' : `Import ${validRows.length} rows`}</button>}
        </div>
      )}
    </>
  );
}
