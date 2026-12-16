import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useMarketplace } from '../../marketplace.jsx';
import ProductPhotos from '../../components/ProductPhotos.jsx';
import { useApi, Loading, ErrorBox, Field, useAction, useToast, Modal, Pill } from '../../components/ui.jsx';
import { money, toCents, when, SPORTS, titleCase, currencySymbol } from '../../format.js';

const blankVariant = (opts) => ({ sku: '', barcode: '', options: Object.fromEntries(opts.map((o) => [o, ''])), price: '', cost: '', reorderPoint: 2, unit: 'each', initialStock: 0 });

export default function ProductForm() {
  const { productId } = useParams();
  const isNew = !productId;
  const { club, base } = useClub();
  const { modules: mods = {} } = useMarketplace();
  const locationsOn = !!mods.locations;
  const hasOwnerVenues = club.role === 'OWNER' && (club.locations?.length || 0) >= 1;
  const hasMultiVenues = club.role === 'OWNER' && (club.locations?.length || 0) > 1;
  const capi = useClubApi();
  const nav = useNavigate();
  const { data: templates } = useApi('/clubs/templates');
  const { data: clubCategories } = useApi(`/clubs/${club.id}/categories`);
  const { data: existing, reload } = useApi(isNew ? null : `/clubs/${club.id}/products/${productId}`);
  const [form, setForm] = useState(null);
  const [stockModal, setStockModal] = useState(null); // { kind, variant }
  const defLocId = club.locations?.find((l) => l.isDefault)?.id || club.locations?.[0]?.id || '';
  const [openLocId, setOpenLocId] = useState(defLocId);
  const [stockForm, setStockForm] = useState({ qty: '', note: '', outcome: 'WRITE_OFF', locationId: defLocId });
  const act = useAction();
  const [toast, showToast] = useToast();

  useEffect(() => {
    if (isNew && templates && !form) {
      const sport = club.sports?.[0] || 'Badminton';
      const t = templates.find((x) => x.sport === sport) || templates[0];
      setForm({ name: '', brand: '', model: '', sport, templateId: t?.id || '', category: t?.name || '', attributes: {}, sellPos: true, sellOnline: true, allowStringing: !!t?.allowStringingDefault, variants: [blankVariant(t?.variantOptions || [])] });
    }
    if (existing) {
      setForm({
        name: existing.name, brand: existing.brand || '', model: existing.model || '', sport: existing.sport, templateId: existing.templateId || '', category: existing.category,
        attributes: existing.attributes || {}, sellPos: existing.sellPos !== false, sellOnline: existing.sellOnline, allowStringing: existing.allowStringing,
        variants: existing.variants.map((v) => ({ ...v, price: (v.priceCents / 100).toFixed(2), cost: v.costCents != null ? (v.costCents / 100).toFixed(2) : '' }))
      });
    }
  }, [isNew, templates, existing]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!form || !templates) return <Loading />;
  const sportTemplates = templates.filter((t) => t.sport === form.sport);
  const template = templates.find((t) => t.id === form.templateId);
  const customCats = (clubCategories || []).filter((c) => c.sport === form.sport && c.isCustom);
  const optionNames = [...new Set([...(template?.variantOptions || []), ...form.variants.flatMap((v) => Object.keys(v.options || {}))])];
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const setVar = (i, k, v) => setForm((f) => ({ ...f, variants: f.variants.map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));
  const setOpt = (i, k, v) => setForm((f) => ({ ...f, variants: f.variants.map((x, j) => (j === i ? { ...x, options: { ...x.options, [k]: v } } : x)) }));

  const changeSport = (nextSport) => {
    const firstTpl = templates.find((x) => x.sport === nextSport);
    setForm((f) => ({
      ...f,
      sport: nextSport,
      templateId: firstTpl?.id || '',
      category: firstTpl?.name || '',
      allowStringing: isNew ? !!firstTpl?.allowStringingDefault : f.allowStringing,
      variants: f.variants.map((v) => ({ ...v, options: Object.fromEntries((firstTpl?.variantOptions || []).map((o) => [o, v.options?.[o] || ''])) }))
    }));
  };

  const pickTemplate = (id) => {
    const t = templates.find((x) => x.id === id);
    setForm((f) => ({
      ...f,
      templateId: id,
      category: t ? t.name : f.category,
      allowStringing: isNew && t ? !!t.allowStringingDefault : f.allowStringing,
      variants: f.variants.map((v) => ({ ...v, options: Object.fromEntries((t?.variantOptions || []).map((o) => [o, v.options?.[o] || ''])) }))
    }));
  };

  const save = () => act.run(async () => {
    const body = {
      name: form.name, brand: form.brand || null, model: form.model || null, sport: form.sport, category: form.category, templateId: form.templateId || null,
      attributes: form.attributes, sellPos: form.sellPos, sellOnline: form.sellOnline, allowStringing: form.allowStringing,
      variants: form.variants.map((v) => ({
        ...(v.id && { id: v.id }), sku: v.sku, barcode: v.barcode || null,
        options: Object.fromEntries(Object.entries(v.options || {}).filter(([, val]) => val)),
      priceCents: toCents(v.price || 0), costCents: v.cost === '' ? null : toCents(v.cost), reorderPoint: Number(v.reorderPoint) || 0, unit: v.unit || 'each',
        ...(!v.id && { initialStock: Number(v.initialStock) || 0 })
      })),
      ...(hasMultiVenues && (openLocId || defLocId) && { locationId: openLocId || defLocId })
    };
    if (isNew) {
      const p = await capi.post('/products', body);
      nav(base + '/inventory/' + p.id, { replace: true });
    } else {
      await capi.patch('/products/' + productId, body);
      showToast('Product saved');
      await reload();
    }
  });

  const archive = () => act.run(async () => {
    if (!window.confirm('Archive this product? It disappears from the POS and store; history stays.')) return;
    await capi.del('/products/' + productId);
    nav(base + '/inventory');
  });

  const doStock = () => act.run(async () => {
    const { kind, variant } = stockModal;
    const qty = Number(stockForm.qty);
    const loc = stockForm.locationId || defLocId || undefined;
    if (kind === 'receive') await capi.post('/stock/receive', { ...(loc && { locationId: loc }), ref: stockForm.note || 'Delivery', lines: [{ variantId: variant.id, qty }] });
    if (kind === 'count') await capi.post('/stock/adjust', { ...(loc && { locationId: loc }), variantId: variant.id, counted: qty, note: stockForm.note || 'Stock count' });
    if (kind === 'damage') await capi.post('/damages', { ...(loc && { locationId: loc }), variantId: variant.id, qty, cause: stockForm.note, outcome: stockForm.outcome });
    setStockModal(null); setStockForm({ qty: '', note: '', outcome: 'WRITE_OFF', locationId: defLocId });
    showToast('Stock updated'); await reload();
  });

  return (
    <>
      <div className="page-head">
        <div><Link to={base + '/inventory'} className="small">Inventory</Link><h1>{isNew ? 'Add product' : existing.name}</h1></div>
        <div className="row">
          {!isNew && club.role === 'OWNER' && <button className="btn danger" onClick={archive}>Archive</button>}
          <button className="btn primary" disabled={act.busy} onClick={save}>{act.busy ? 'Saving…' : isNew ? 'Create product' : 'Save product'}</button>
        </div>
      </div>
      <ErrorBox error={act.error} />
      <div className="split split-17">
        <div className="stack">
          <section className="card pad stack">
            <h2>Details</h2>
            <div className="grid g3" style={{ gap: 12 }}>
              <Field label="Product name"><input value={form.name} onChange={(e) => set('name', e.target.value)} /></Field>
              <Field label="Brand"><input value={form.brand} onChange={(e) => set('brand', e.target.value)} /></Field>
              <Field label="Model" hint="Optional model code / name"><input value={form.model} onChange={(e) => set('model', e.target.value)} placeholder={form.name || 'e.g. Astrox 99 Pro'} /></Field>
              <Field label="Sport (Level 1)"><select value={form.sport} onChange={(e) => changeSport(e.target.value)}>{SPORTS.map((s) => <option key={s}>{s}</option>)}{!SPORTS.includes(form.sport) && <option value={form.sport}>{form.sport}</option>}</select></Field>
              <Field label="Subcategory spec template"><select value={form.templateId} onChange={(e) => pickTemplate(e.target.value)}><option value="">Custom / none</option>{sportTemplates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></Field>
              <Field label="Subcategory name (Level 2)" hint="Pick standard or type club custom">
                <input list="club-cat-list" value={form.category} onChange={(e) => set('category', e.target.value)} />
                <datalist id="club-cat-list">{[...sportTemplates.map((t) => t.name), ...customCats.map((c) => c.name)].filter((v, i, a) => a.indexOf(v) === i).map((c) => <option key={c} value={c} />)}</datalist>
              </Field>
              <Field label="Player level" hint="Players can filter the shop by this"><select value={form.attributes.level || ''} onChange={(e) => set('attributes', { ...form.attributes, level: e.target.value })}><option value="">Not set</option>{['Beginner', 'Intermediate', 'Advanced', 'Pro', 'All levels'].map((l) => <option key={l}>{l}</option>)}</select></Field>
            </div>
          </section>
          {template && template.attributes.length > 0 && (
            <section className="card pad stack">
              <div className="spread"><h2>Attributes</h2><span className="muted small">Shown to players as product details</span></div>
              <div className="grid g4" style={{ gap: 12 }}>
                {template.attributes.map((a) => (
                  <Field key={a.key} label={a.label}>
                    {a.options ? (
                      <select value={form.attributes[a.key] || ''} onChange={(e) => set('attributes', { ...form.attributes, [a.key]: e.target.value })}><option value="">—</option>{a.options.map((o) => <option key={o}>{o}</option>)}</select>
                    ) : <input value={form.attributes[a.key] || ''} placeholder={a.placeholder || ''} onChange={(e) => set('attributes', { ...form.attributes, [a.key]: e.target.value })} />}
                  </Field>
                ))}
              </div>
            </section>
          )}
          {!isNew && <ProductPhotos clubId={club.id} productId={productId} />}
          <section className="card">
            <div className="card-head">
              <h2>Variants</h2>
              <div className="row" style={{ gap: 10 }}>
                {isNew && hasOwnerVenues && (
                  <label className="row small" style={{ gap: 6 }}>Opening venue
                    <select className="input" style={{ width: 'auto', minHeight: 34 }} value={openLocId || defLocId} onChange={(e) => setOpenLocId(e.target.value)}>
                      {club.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                    </select>
                  </label>
                )}
                <button className="btn small" onClick={() => set('variants', [...form.variants, blankVariant(optionNames)])}>Add variant</button>
              </div>
            </div>
            <div className="table-wrap">
              <table className="t">
                <thead><tr>{optionNames.map((o) => <th key={o}>{titleCase(o)}</th>)}<th>SKU</th><th>Barcode</th><th>Price ({currencySymbol(club.currency)})</th>{club.role === 'OWNER' && <th>Cost ({currencySymbol(club.currency)})</th>}<th>Reorder at</th><th>Unit</th><th className="num">{isNew ? 'Opening stock' : 'In stock'}</th>{!isNew && <th />}</tr></thead>
                <tbody>
                  {form.variants.map((v, i) => (
                    <tr key={v.id || i}>
                      {optionNames.map((o) => <td key={o}><input className="input" style={{ minWidth: 70 }} aria-label={o} value={v.options?.[o] || ''} onChange={(e) => setOpt(i, o, e.target.value)} /></td>)}
                      <td><input className="input mono" style={{ minWidth: 130 }} aria-label="SKU" value={v.sku} onChange={(e) => setVar(i, 'sku', e.target.value)} /></td>
                      <td><input className="input mono" style={{ minWidth: 110 }} aria-label="Barcode" value={v.barcode || ''} onChange={(e) => setVar(i, 'barcode', e.target.value)} /></td>
                      <td><input className="input" style={{ width: 90 }} aria-label="Price" inputMode="decimal" value={v.price} onChange={(e) => setVar(i, 'price', e.target.value)} /></td>
                      {club.role === 'OWNER' && <td><input className="input" style={{ width: 90 }} aria-label="Cost" inputMode="decimal" value={v.cost} onChange={(e) => setVar(i, 'cost', e.target.value)} /></td>}
                      <td><input className="input" style={{ width: 70 }} aria-label="Reorder point" type="number" min="0" value={v.reorderPoint} onChange={(e) => setVar(i, 'reorderPoint', e.target.value)} /></td>
                      <td><select className="input" aria-label="Unit" value={v.unit} onChange={(e) => setVar(i, 'unit', e.target.value)}><option value="each">each</option><option value="m">metres</option></select></td>
                      <td className="num">
                        {v.id ? (
                          <div className="stack" style={{ gap: 2, alignItems: 'flex-end' }}>
                            <span className="mono">{v.stock}</span>
                            {hasMultiVenues && (
                              <span className="muted small" style={{ whiteSpace: 'nowrap' }}>
                                {club.locations.map((l) => `${l.name}: ${v.stockByLocation?.[l.id] ?? 0}`).join(' · ')}
                              </span>
                            )}
                          </div>
                        ) : <input className="input" style={{ width: 80 }} aria-label="Opening stock" type="number" min="0" value={v.initialStock} onChange={(e) => setVar(i, 'initialStock', e.target.value)} />}
                      </td>
                      {!isNew && <td>{v.id && !v.isService && (
                        <div className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                          <button className="btn small" onClick={() => { setStockForm({ qty: '', note: '', outcome: 'WRITE_OFF', locationId: defLocId }); setStockModal({ kind: 'receive', variant: v }); }}>Receive</button>
                          <button className="btn small" onClick={() => { setStockForm({ qty: '', note: '', outcome: 'WRITE_OFF', locationId: defLocId }); setStockModal({ kind: 'count', variant: v }); }}>Count</button>
                          <button className="btn small danger" onClick={() => { setStockForm({ qty: '', note: '', outcome: 'WRITE_OFF', locationId: defLocId }); setStockModal({ kind: 'damage', variant: v }); }}>Damaged</button>
                        </div>
                      )}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
        <div className="stack">
          <section className="card pad">
            <h2 style={{ marginBottom: 6 }}>Where it sells</h2>
            <label className="check"><input type="checkbox" checked={form.sellPos} onChange={(e) => set('sellPos', e.target.checked)} />Point of sale</label>
            <label className="check"><input type="checkbox" checked={form.sellOnline} onChange={(e) => set('sellOnline', e.target.checked)} />Online store and app</label>
            <label className="check"><input type="checkbox" checked={form.allowStringing} onChange={(e) => set('allowStringing', e.target.checked)} />Offer stringing with this racket</label>
          </section>
          {!isNew && (
            <section className="card pad stack">
              <h2>Stock movements</h2>
              {existing.movements.length === 0 && <span className="muted small">No movements yet.</span>}
              {existing.movements.map((m) => (
                <div key={m.id} className="kv small">
                  <span className="stack" style={{ gap: 2 }}><span>{titleCase(m.reason)} {m.ref ? '· ' + m.ref : ''}</span><span className="muted">{m.variant.sku}{(locationsOn || hasMultiVenues) && m.location?.name ? ' · ' + m.location.name : ''} · {when(m.createdAt)}</span></span>
                  <Pill tone={m.qty < 0 ? '' : 'blue'}>{m.qty > 0 ? '+' : ''}{m.qty}</Pill>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
      <Modal open={!!stockModal} onClose={() => setStockModal(null)} title={stockModal ? { receive: 'Receive stock', count: 'Stock count', damage: 'Log damaged stock' }[stockModal.kind] : ''}>
        {stockModal && <p className="muted">{stockModal.variant.sku} · currently {stockModal.variant.stock} {(locationsOn || hasMultiVenues) ? 'across all venues' : 'in stock'}</p>}
        {(locationsOn || hasMultiVenues) && club.locations?.length > 1 && stockModal && (
          <Field label="Venue / location">
            <select value={stockForm.locationId || defLocId} onChange={(e) => setStockForm({ ...stockForm, locationId: e.target.value })}>
              {club.locations.map((l) => <option key={l.id} value={l.id}>{l.name} ({stockModal.variant.stockByLocation?.[l.id] ?? 0} here)</option>)}
            </select>
          </Field>
        )}
        <Field label={stockModal?.kind === 'count' ? ((locationsOn || hasMultiVenues) ? 'Counted at this venue' : 'Counted on the shelf') : 'Quantity'}><input type="number" min="0" value={stockForm.qty} onChange={(e) => setStockForm({ ...stockForm, qty: e.target.value })} /></Field>
        <Field label={stockModal?.kind === 'damage' ? 'What happened' : stockModal?.kind === 'receive' ? 'Delivery or PO reference' : 'Note'}><input value={stockForm.note} onChange={(e) => setStockForm({ ...stockForm, note: e.target.value })} /></Field>
        {stockModal?.kind === 'damage' && (
          <Field label="Outcome"><select value={stockForm.outcome} onChange={(e) => setStockForm({ ...stockForm, outcome: e.target.value })}><option value="WRITE_OFF">Write off</option><option value="VENDOR_CLAIM">Claim from vendor</option><option value="CARRIER_CLAIM">Claim from carrier</option></select></Field>
        )}
        <button className="btn primary" disabled={stockForm.qty === '' || act.busy || (stockModal?.kind === 'damage' && stockForm.note.length < 3)} onClick={doStock}>Save</button>
      </Modal>
      {toast}
      <span className="muted small">{!isNew && `Prices include no tax; tax (${(club.taxRateBps / 100).toFixed(2)}%) is added at checkout. Example: ${money(toCents(form.variants[0]?.price || 0))} + tax.`}</span>
    </>
  );
}
