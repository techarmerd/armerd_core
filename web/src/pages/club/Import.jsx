import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useClub } from '../../components/Layouts.jsx';
import { SPORTS } from '../../format.js';
import { useClubApi } from '../../clubApi.js';
import { ErrorBox, useAction, parseCSV } from '../../components/ui.jsx';

const FIELDS = [
  ['name', 'Product name', true, ['name', 'item', 'product', 'title', 'description']],
  ['brand', 'Brand', false, ['brand', 'make', 'manufacturer']],
  ['sport', 'Sport', true, ['sport']],
  ['category', 'Category', true, ['category', 'cat', 'type', 'department']],
  ['sku', 'SKU', true, ['sku', 'code', 'item code', 'product code']],
  ['barcode', 'Barcode', false, ['barcode', 'upc', 'ean', 'gtin']],
  ['option1', 'Option 1 value (size, weight…)', false, ['size', 'weight', 'option', 'option1', 'variant']],
  ['option2', 'Option 2 value (grip, colour…)', false, ['grip', 'color', 'colour', 'option2']],
  ['price', 'Retail price', true, ['price', 'retail', 'sell', 'rrp']],
  ['cost', 'Cost price', false, ['cost', 'buy', 'wholesale']],
  ['qty', 'Quantity on hand', false, ['qty', 'quantity', 'stock', 'on hand', 'onhand', 'count']]
];

const TEMPLATE = 'name,brand,sport,category,sku,barcode,size,grip,price,cost,qty\nAstrox 88D Pro,Yonex,Badminton,Badminton racquet,YX-AX88D-4U-G5,,4U,G5,239.00,140.00,3\n';

export default function Import() {
  const { club, base, reloadClub } = useClub();
  const capi = useClubApi();
  const [file, setFile] = useState(null);
  const [map, setMap] = useState({});
  const [opt, setOpt] = useState({ option1Name: 'size', option2Name: 'grip', defaultSport: club.sports[0] || 'Tennis', defaultCategory: 'Accessories' });
  const [result, setResult] = useState(null);
  const act = useAction();

  const load = async (f) => {
    const parsed = parseCSV(await f.text());
    const guess = {};
    for (const [key, , , words] of FIELDS) {
      const i = parsed.headers.findIndex((h) => words.includes(h.toLowerCase()));
      if (i >= 0) guess[key] = i;
    }
    if (guess.option1 != null) setOpt((o) => ({ ...o, option1Name: parsed.headers[guess.option1].toLowerCase() }));
    if (guess.option2 != null) setOpt((o) => ({ ...o, option2Name: parsed.headers[guess.option2].toLowerCase() }));
    setFile({ name: f.name, ...parsed });
    setMap(guess);
    setResult(null);
  };

  const cell = (row, key) => (map[key] != null ? (row[map[key]] || '').trim() : '');
  const rows = (file?.rows || []).map((r) => ({
    name: cell(r, 'name'), brand: cell(r, 'brand'), sport: cell(r, 'sport') || opt.defaultSport, category: cell(r, 'category') || opt.defaultCategory,
    sku: cell(r, 'sku'), barcode: cell(r, 'barcode') || undefined,
    option1Name: opt.option1Name, option1: cell(r, 'option1'), option2Name: opt.option2Name, option2: cell(r, 'option2'),
    price: cell(r, 'price').replace(/[^0-9.]/g, '') || '0', cost: cell(r, 'cost').replace(/[^0-9.]/g, '') || undefined, qty: cell(r, 'qty').replace(/[^0-9]/g, '') || '0'
  }));
  const bad = rows.filter((r) => !r.name || !r.sku).length;
  const missingRequired = FIELDS.filter(([k, , req]) => req && map[k] == null && !['sport', 'category'].includes(k)).map(([, l]) => l);

  const submit = () => act.run(async () => {
    const r = await capi.post('/products/import', { rows: rows.filter((x) => x.name && x.sku) });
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
        <button className="btn" onClick={downloadTemplate}>Download template</button>
      </div>
      <div className="card pad stack">
        <h2>1. Choose your stock sheet</h2>
        <p className="muted">Export your current spreadsheet as CSV. One row per size or variant; rows with the same brand and name become one product.</p>
        <input type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={(e) => e.target.files[0] && load(e.target.files[0])} />
      </div>
      {file && (
        <div className="card pad stack">
          <div className="spread"><h2>2. Match your columns</h2><span className="muted small">{file.name} · {file.rows.length} rows</span></div>
          <div className="grid g3" style={{ gap: 12 }}>
            {FIELDS.map(([key, label, req]) => (
              <label key={key} className="field">{label}{req && ' *'}
                <select value={map[key] ?? ''} onChange={(e) => setMap({ ...map, [key]: e.target.value === '' ? undefined : Number(e.target.value) })}>
                  <option value="">{key === 'sport' ? `Use "${opt.defaultSport}"` : key === 'category' ? `Use "${opt.defaultCategory}"` : 'Not in my sheet'}</option>
                  {file.headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                </select>
              </label>
            ))}
            <label className="field">Option 1 is called<input value={opt.option1Name} onChange={(e) => setOpt({ ...opt, option1Name: e.target.value.toLowerCase() })} /></label>
            <label className="field">Option 2 is called<input value={opt.option2Name} onChange={(e) => setOpt({ ...opt, option2Name: e.target.value.toLowerCase() })} /></label>
            <label className="field">Default sport<select value={opt.defaultSport} onChange={(e) => setOpt({ ...opt, defaultSport: e.target.value })}>{[...SPORTS, 'Multi'].map((s) => <option key={s}>{s}</option>)}</select></label>
          </div>
          <h2>3. Check the first rows</h2>
          <div className="table-wrap">
            <table className="t">
              <thead><tr><th>Name</th><th>Brand</th><th>Sport</th><th>Category</th><th>SKU</th><th>{opt.option1Name}</th><th>{opt.option2Name}</th><th className="num">Price</th><th className="num">Qty</th></tr></thead>
              <tbody>{rows.slice(0, 8).map((r, i) => <tr key={i}><td>{r.name || <span className="pill warn">missing</span>}</td><td>{r.brand}</td><td>{r.sport}</td><td>{r.category}</td><td className="mono">{r.sku || <span className="pill warn">missing</span>}</td><td>{r.option1}</td><td>{r.option2}</td><td className="num">{r.price}</td><td className="num">{r.qty}</td></tr>)}</tbody>
            </table>
          </div>
          {missingRequired.length > 0 && <div className="error">Match these columns first: {missingRequired.join(', ')}</div>}
          {bad > 0 && <div className="banner">{bad} rows without a name or SKU will be skipped.</div>}
          <ErrorBox error={act.error} />
          {result
            ? <div className="banner info">Imported {result.created} products with {result.variants} variants.{result.skipped ? ` ${result.skipped} rows skipped because the SKU already exists.` : ''} <Link to={base + '/inventory'}>View inventory</Link></div>
            : <button className="btn accent big" disabled={act.busy || missingRequired.length > 0} onClick={submit}>{act.busy ? 'Importing…' : `Import ${rows.length - bad} rows`}</button>}
        </div>
      )}
    </>
  );
}
