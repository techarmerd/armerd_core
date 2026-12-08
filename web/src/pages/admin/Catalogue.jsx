import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Empty, Pill, Modal, Field, useAction, useToast, parseCSV } from '../../components/ui.jsx';
import { Gear } from '../../components/Gear.jsx';
import { inr, toCents, when, SPORTS } from '../../format.js';
import { Tabs } from './adminKit.jsx';

const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Pro', 'All levels'];
const PAGE = 40;

export default function Catalogue() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'requests' ? 'requests' : 'items';
  const pending = useApi('/admin/catalog-requests?status=PENDING');
  return (
    <>
      <div className="page-head"><div><div className="sub">The master list clubs add items from. Edits here don’t change items clubs already stock.</div><h1>Catalogue</h1></div></div>
      <Tabs value={tab} onChange={(k) => setParams(k === 'items' ? {} : { tab: k })} tabs={[['items', 'Items'], ['requests', 'Club requests', pending.data?.length]]} />
      {tab === 'items' ? <Items /> : <Requests onChanged={pending.reload} />}
    </>
  );
}

// ---------------------------------------------------------------- items
function Items() {
  const can = useCan();
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [sport, setSport] = useState('');
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState('');
  const [active, setActive] = useState('1');
  const [limit, setLimit] = useState(PAGE);
  const [edit, setEdit] = useState(null); // item | 'new'
  const [importing, setImporting] = useState(false);
  const [toast, showToast] = useToast();
  const act = useAction();
  useEffect(() => { const t = setTimeout(() => { setDq(q); setLimit(PAGE); }, 250); return () => clearTimeout(t); }, [q]);
  const qs = new URLSearchParams({ limit: String(limit), ...(dq && { q: dq }), ...(sport && { sport }), ...(category && { category }), ...(level && { level }), ...(active && { active }) }).toString();
  const { data, error, reload } = useApi('/admin/catalog?' + qs);

  const toggle = (i) => act.run(async () => {
    if (i.active && !window.confirm(`Retire ${i.brand} ${i.name}? Clubs can’t add it any more; shops that already stock it keep it.`)) return;
    await api('/admin/catalog/' + i.id, { method: 'PATCH', body: { active: !i.active } });
    showToast(i.active ? 'Retired' : 'Restored'); reload();
  });

  return (
    <>
      <div className="filters-row" style={{ justifyContent: 'space-between' }}>
        <input className="input" style={{ width: 320 }} type="search" aria-label="Search the catalogue" placeholder="Search brand, model or category" value={q} onChange={(e) => setQ(e.target.value)} />
        {can('catalog') && <div className="row"><button className="btn" onClick={() => setImporting(true)}>Import CSV</button><button className="btn primary" onClick={() => setEdit('new')}>Add item</button></div>}
      </div>
      <div className="filters-row">
        <div className="chips">
          <button className={'chip ' + (sport === '' ? 'on' : '')} onClick={() => { setSport(''); setCategory(''); }}>All sports</button>
          {SPORTS.map((s) => <button key={s} className={'chip ' + (sport === s ? 'on' : '')} onClick={() => { setSport(s); setCategory(''); }}>{s}{data?.sports?.find((x) => x.sport === s) ? ` · ${data.sports.find((x) => x.sport === s).count}` : ''}</button>)}
        </div>
      </div>
      <div className="filters-row">
        <select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setLimit(PAGE); }}><option value="">All categories</option>{(data?.categories || []).map((c) => <option key={c}>{c}</option>)}</select>
        <select aria-label="Level" value={level} onChange={(e) => { setLevel(e.target.value); setLimit(PAGE); }}><option value="">Any level</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
        <select aria-label="Status" value={active} onChange={(e) => setActive(e.target.value)}><option value="1">Active</option><option value="0">Retired</option><option value="">Active and retired</option></select>
      </div>
      <ErrorBox error={error || act.error} />
      {!data ? <Loading /> : (
        <section className="card table-wrap">
          <div className="card-head"><strong>{data.total.toLocaleString()} items</strong><span className="muted small">Suggested prices are an INR reference; clubs set their own in their currency</span></div>
          {data.items.length === 0 && <Empty>Nothing matches.</Empty>}
          {data.items.length > 0 && (
            <table className="t">
              <thead><tr><th>Item</th><th>Category</th><th>Level</th><th className="num">Suggested</th><th className="num">Options</th><th className="num">Clubs stocking</th><th /></tr></thead>
              <tbody>{data.items.map((i) => (
                <tr key={i.id} style={{ opacity: i.active ? 1 : 0.55 }}>
                  <td><span className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><span className="cat-thumb" data-sport={i.sport} style={{ flex: '0 0 40px', height: 40 }}><Gear product={i} /></span><span><strong style={{ fontWeight: 500 }}>{i.brand} {i.name}</strong><div className="muted small">{i.sport}</div></span></span></td>
                  <td className="muted small">{i.category}</td>
                  <td>{i.level ? <Pill>{i.level}</Pill> : '—'}</td>
                  <td className="num">{inr(i.suggestedCents)}</td>
                  <td className="num">{i.variants.length}</td>
                  <td className="num">{i.clubs}</td>
                  <td>{can('catalog') && <span className="row" style={{ gap: 6, justifyContent: 'flex-end', flexWrap: 'nowrap' }}><button className="btn small" onClick={() => setEdit(i)}>Edit</button><button className={'btn small ' + (i.active ? 'danger' : '')} disabled={act.busy} onClick={() => toggle(i)}>{i.active ? 'Retire' : 'Restore'}</button></span>}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
          {data.items.length < data.total && <div style={{ padding: 14 }}><button className="btn block" onClick={() => setLimit((n) => n + PAGE)}>Show more ({data.total - data.items.length} left)</button></div>}
        </section>
      )}
      <ItemModal item={edit} categories={data?.categories || []} templates={data?.templates || []} onClose={() => setEdit(null)} onSaved={(m) => { setEdit(null); showToast(m); reload(); }} />
      <ImportModal open={importing} onClose={() => setImporting(false)} onDone={(m) => { setImporting(false); showToast(m); reload(); }} />
      {toast}
    </>
  );
}

// "Option name" + comma-separated values <-> the variants array the API stores.
const toVariants = (name, values) => {
  const vals = values.split(',').map((v) => v.trim()).filter(Boolean);
  return !name.trim() || !vals.length ? [{ options: {} }] : vals.map((v) => ({ options: { [name.trim()]: v } }));
};
const fromVariants = (variants) => {
  const keys = [...new Set(variants.flatMap((v) => Object.keys(v.options || {})))];
  return { complex: keys.length > 1, name: keys[0] || '', values: keys.length === 1 ? variants.map((v) => v.options[keys[0]]).join(', ') : '' };
};

function ItemModal({ item, categories, templates = [], onClose, onSaved }) {
  const isNew = item === 'new';
  const blank = { sport: 'Badminton', category: 'Rackets', brand: '', name: '', model: '', level: '', price: '', allowStringing: true, attributes: {}, optName: 'weight', optValues: '3U, 4U' };
  const [f, setF] = useState(blank);
  const [complex, setComplex] = useState(false);
  const act = useAction();
  useEffect(() => {
    if (!item) return;
    act.setError(null);
    if (isNew) { setF(blank); setComplex(false); return; }
    const v = fromVariants(item.variants);
    setComplex(v.complex);
    setF({ sport: item.sport, category: item.category, brand: item.brand, name: item.name, model: item.model || item.name, level: item.level || '', price: (item.suggestedCents / 100).toFixed(2), allowStringing: item.allowStringing, attributes: item.attributes || {}, optName: v.name, optValues: v.values });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item]);
  if (!item) return <Modal open={false} onClose={onClose} title="" />;
  const sportTemplates = templates.filter((t) => t.sport === f.sport);
  const tpl = sportTemplates.find((t) => t.name.toLowerCase() === (f.category || '').toLowerCase());
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const changeSport = (e) => {
    const s = e.target.value;
    const first = templates.find((t) => t.sport === s);
    setF({ ...f, sport: s, category: first?.name || '', allowStringing: !!first?.allowStringingDefault, attributes: {} });
  };
  const changeCategory = (e) => {
    const c = e.target.value;
    const match = sportTemplates.find((t) => t.name === c);
    setF({ ...f, category: c, ...(isNew && match ? { allowStringing: !!match.allowStringingDefault } : {}) });
  };
  const save = () => act.run(async () => {
    const body = { sport: f.sport, category: f.category, templateId: tpl?.id || null, brand: f.brand, name: f.name, model: f.model || f.name, level: f.level || null, suggestedCents: toCents(f.price), attributes: f.attributes, allowStringing: f.allowStringing, ...(!complex && { variants: toVariants(f.optName, f.optValues) }) };
    await api(isNew ? '/admin/catalog' : '/admin/catalog/' + item.id, { method: isNew ? 'POST' : 'PATCH', body });
    onSaved(isNew ? 'Item added' : 'Item saved');
  });
  return (
    <Modal open onClose={onClose} title={isNew ? 'Add a catalogue item' : `Edit ${item.brand} ${item.name}`}>
      <div className="stack" style={{ gap: 12, minWidth: 'min(620px, 84vw)' }}>
        <div className="grid g2" style={{ gap: 12 }}>
          <Field label="Sport (Level 1)"><select value={f.sport} onChange={changeSport}>{SPORTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Subcategory (Level 2)">
            {sportTemplates.length > 0
              ? <select value={f.category} onChange={changeCategory}>{sportTemplates.map((t) => <option key={t.id} value={t.name}>{t.name}</option>)}{!sportTemplates.some((t) => t.name === f.category) && f.category && <option value={f.category}>{f.category}</option>}</select>
              : <><input list="cat-list" value={f.category} onChange={set('category')} placeholder="e.g. Rackets" /><datalist id="cat-list">{categories.map((c) => <option key={c} value={c} />)}</datalist></>}
          </Field>
          <Field label="Brand"><input value={f.brand} onChange={set('brand')} /></Field>
          <Field label="Product name"><input value={f.name} onChange={set('name')} /></Field>
          <Field label="Model"><input value={f.model} onChange={set('model')} placeholder={f.name || 'Model code'} /></Field>
          <Field label="Player level"><select value={f.level} onChange={set('level')}><option value="">Not set</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></Field>
          <Field label="Suggested price (INR)"><input inputMode="decimal" value={f.price} onChange={set('price')} /></Field>
        </div>
        {tpl?.attributes?.length > 0 && (
          <div className="grid g2" style={{ gap: 10 }}>
            {tpl.attributes.map((a) => (
              <Field key={a.key} label={a.label}>
                {a.options
                  ? <select value={f.attributes?.[a.key] || ''} onChange={(e) => setF({ ...f, attributes: { ...f.attributes, [a.key]: e.target.value } })}><option value="">—</option>{a.options.map((o) => <option key={o}>{o}</option>)}</select>
                  : <input value={f.attributes?.[a.key] || ''} placeholder={a.placeholder || ''} onChange={(e) => setF({ ...f, attributes: { ...f.attributes, [a.key]: e.target.value } })} />}
              </Field>
            ))}
          </div>
        )}
        {complex
          ? <div className="banner">This item has more than one kind of option. Update its options through CSV import.</div>
          : <div className="grid g2" style={{ gap: 12 }}>
              <Field label="Option name" hint="e.g. size, grip, weight. Leave empty if there are none"><input value={f.optName} onChange={set('optName')} /></Field>
              <Field label="Option values" hint="Comma separated, e.g. US 8, US 9, US 10"><input value={f.optValues} onChange={set('optValues')} /></Field>
            </div>}
        <label className="check"><input type="checkbox" checked={f.allowStringing} onChange={(e) => setF({ ...f, allowStringing: e.target.checked })} />Racquet that can be strung at checkout</label>
        <ErrorBox error={act.error} />
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={act.busy || !f.brand || !f.name || !f.category || !f.price} onClick={save}>{isNew ? 'Add item' : 'Save'}</button></div>
      </div>
    </Modal>
  );
}

const IMPORT_COLS = ['sport', 'category', 'brand', 'name', 'level', 'price', 'option1Name', 'option1', 'option2Name', 'option2', 'allowStringing'];

function ImportModal({ open, onClose, onDone }) {
  const [rows, setRows] = useState(null);
  const [file, setFile] = useState('');
  const act = useAction();
  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f.name);
    const parsed = parseCSV(await f.text());
    const head = parsed[0].map((h) => h.trim());
    const idx = Object.fromEntries(IMPORT_COLS.map((c) => [c, head.findIndex((h) => h.toLowerCase() === c.toLowerCase())]));
    setRows(parsed.slice(1).filter((r) => r.some((c) => c.trim())).map((r) => Object.fromEntries(IMPORT_COLS.map((c) => [c, idx[c] >= 0 ? (r[idx[c]] || '').trim() : '']))));
  };
  const template = () => {
    const csv = IMPORT_COLS.join(',') + '\nBadminton,Rackets,Yonex,Astrox 99 Pro,Pro,18500,weight,4U,gripSize,G5,yes\nBadminton,Rackets,Yonex,Astrox 99 Pro,Pro,18500,weight,3U,gripSize,G4,yes\n';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'catalogue-template.csv'; a.click();
  };
  const go = () => act.run(async () => {
    const r = await api('/admin/catalog/import', { method: 'POST', body: { rows } });
    setRows(null); setFile('');
    onDone(`${r.created} added, ${r.updated} updated`);
  });
  return (
    <Modal open={open} onClose={onClose} title="Import catalogue items from CSV">
      <div className="stack" style={{ gap: 12, minWidth: 'min(560px, 84vw)' }}>
        <span className="muted small">One row per option (size, grip…). Rows with the same sport, brand and model become one item; existing items are updated.</span>
        <div className="row"><button className="btn small" onClick={template}>Download a template</button><input type="file" accept=".csv,text/csv" onChange={onFile} aria-label="CSV file" /></div>
        {rows && <div className="banner info">{file}: {rows.length} rows ready to import.</div>}
        <ErrorBox error={act.error} />
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={act.busy || !rows?.length} onClick={go}>Import {rows?.length || ''} rows</button></div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- requests
function Requests({ onChanged }) {
  const can = useCan();
  const [status, setStatus] = useState('PENDING');
  const { data, error, reload } = useApi('/admin/catalog-requests' + (status ? '?status=' + status : ''));
  const [approve, setApprove] = useState(null);
  const [toast, showToast] = useToast();
  const act = useAction();
  const done = (m) => { showToast(m); reload(); onChanged?.(); };
  const reject = (r) => act.run(async () => {
    const note = window.prompt(`Why can’t ${r.brand} ${r.name} be added? The club is told.`);
    if (!note || note.trim().length < 3) return;
    await api(`/admin/catalog-requests/${r.id}/reject`, { method: 'POST', body: { adminNote: note.trim() } });
    done('Rejected');
  });
  return (
    <>
      <div className="chips">{[['PENDING', 'Pending'], ['APPROVED', 'Approved'], ['REJECTED', 'Rejected'], ['', 'All']].map(([k, l]) => <button key={k || 'all'} className={'chip ' + (status === k ? 'on' : '')} onClick={() => setStatus(k)}>{l}</button>)}</div>
      <ErrorBox error={error || act.error} />
      {!data ? <Loading /> : data.length === 0 ? <Empty>No {status ? status.toLowerCase() : ''} requests.</Empty> : (
        <section className="card">
          {data.map((r) => (
            <div key={r.id} className="listrow" style={{ cursor: 'default', alignItems: 'flex-start' }}>
              <span className="stack" style={{ gap: 3 }}>
                <strong>{r.brand} {r.name}</strong>
                <span className="muted small">{r.sport} · {r.category} · asked by {r.requestedBy || 'staff'} at {r.club.name} ({r.club.city}) · {when(r.createdAt)}</span>
                {r.notes && <span className="small">“{r.notes}”</span>}
                {r.adminNote && <span className="small muted">Armerd: {r.adminNote}</span>}
              </span>
              <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                {r.status === 'PENDING' && can('catalog') ? <><button className="btn small" disabled={act.busy} onClick={() => reject(r)}>Reject</button><button className="btn primary small" onClick={() => setApprove(r)}>Approve</button></> : <Pill tone={r.status === 'APPROVED' ? 'lime' : r.status === 'REJECTED' ? 'warn' : ''}>{r.status.charAt(0) + r.status.slice(1).toLowerCase()}</Pill>}
              </span>
            </div>
          ))}
        </section>
      )}
      <ApproveModal req={approve} onClose={() => setApprove(null)} onDone={(m) => { setApprove(null); done(m); }} />
      {toast}
    </>
  );
}

function ApproveModal({ req, onClose, onDone }) {
  const [f, setF] = useState({ price: '', level: '', optName: '', optValues: '', allowStringing: false, note: '' });
  const act = useAction();
  useEffect(() => { if (req) { setF({ price: '', level: '', optName: '', optValues: '', allowStringing: /racquet/i.test(req.category), note: '' }); act.setError(null); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [req]);
  if (!req) return <Modal open={false} onClose={onClose} title="" />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const go = () => act.run(async () => {
    await api(`/admin/catalog-requests/${req.id}/approve`, { method: 'POST', body: { suggestedCents: toCents(f.price), level: f.level || null, variants: toVariants(f.optName, f.optValues), allowStringing: f.allowStringing, adminNote: f.note || undefined } });
    onDone(`${req.brand} ${req.name} added to the catalogue`);
  });
  return (
    <Modal open onClose={onClose} title={`Add ${req.brand} ${req.name}`}>
      <div className="stack" style={{ gap: 12, minWidth: 'min(520px, 84vw)' }}>
        <span className="muted small">{req.sport} · {req.category}. This creates the catalogue item and tells {req.club.name}.</span>
        <div className="grid g2" style={{ gap: 12 }}>
          <Field label="Suggested price (INR)"><input inputMode="decimal" value={f.price} onChange={set('price')} /></Field>
          <Field label="Skill level"><select value={f.level} onChange={set('level')}><option value="">Not set</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></Field>
          <Field label="Option name" hint="e.g. size, grip"><input value={f.optName} onChange={set('optName')} /></Field>
          <Field label="Option values" hint="Comma separated"><input value={f.optValues} onChange={set('optValues')} /></Field>
        </div>
        <label className="check"><input type="checkbox" checked={f.allowStringing} onChange={(e) => setF({ ...f, allowStringing: e.target.checked })} />Can be strung at checkout</label>
        <Field label="Note to the club (optional)"><input value={f.note} onChange={set('note')} /></Field>
        <ErrorBox error={act.error} />
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={act.busy || !f.price} onClick={go}>Approve and add</button></div>
      </div>
    </Modal>
  );
}
