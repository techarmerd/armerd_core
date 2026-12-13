import { useEffect, useState } from 'react';
import { assetUrl } from '../../api.js';
import { dist, reachText } from '../../units.js';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useCart } from '../../cart.jsx';
import { useApi, Loading, ErrorBox, Field, useToast } from '../../components/ui.jsx';
import { money, titleCase, optText, setCurrency } from '../../format.js';
import { Gear } from '../../components/Gear.jsx';
import { useLocation2, reachMessage } from '../../location.jsx';
import { useMarketplace } from '../../marketplace.jsx';

export default function ProductPage() {
  const { slug, productId } = useParams();
  const { modules: mods = {} } = useMarketplace();
  const locationsOn = !!mods.locations;
  const nav = useNavigate();
  const { add, cart } = useCart();
  const { data, error } = useApi(`/store/${slug}/products/${productId}`);
  const [pick, setPick] = useState({});
  const [qty, setQty] = useState(1);
  const [fulfil, setFulfil] = useState('PICKUP');
  const [stringOn, setStringOn] = useState(false);
  const [str, setStr] = useState({ stringVariantId: '', stringName: '', tension: '' });
  const [toast, showToast] = useToast();
  const [shot, setShot] = useState(0);
  const { loc, openPicker } = useLocation2();
  const reach = useApi(loc ? `/store/${slug}/reach?lat=${loc.lat}&lng=${loc.lng}` : null);

  useEffect(() => {
    if (!data) return;
    const first = data.product.variants.find((v) => v.stock > 0) || data.product.variants[0];
    if (first) setPick({ ...first.options });
  }, [data]);

  const pickupQs = data && fulfil === 'PICKUP' && loc
    ? new URLSearchParams({ name: data.product.name, ...(data.product.brand && { brand: data.product.brand }), lat: String(loc.lat), lng: String(loc.lng) }).toString()
    : null;
  const pickup = useApi(pickupQs ? `/store/pickup-options?${pickupQs}` : null);

  const product = data?.product;
  const optionNames = data?.optionNames || [];
  const club = data?.club;
  const variants = product?.variants || [];
  const valuesFor = (name) => [...new Set(variants.map((v) => v.options[name]).filter(Boolean))];
  const matches = (opts) => variants.find((v) => optionNames.every((n) => v.options[n] === opts[n]));
  const variant = matches(pick) || (optionNames.length === 0 ? variants[0] : null);
  const available = variant?.stock ?? 0;
  const inCart = cart.lines.filter((l) => l.clubSlug === slug && l.variantId === variant?.id).reduce((s, l) => s + l.qty, 0);
  const maxAdd = Math.min(20, Math.max(0, available - inCart));

  useEffect(() => {
    setQty((q) => Math.max(1, Math.min(Math.max(1, maxAdd), q)));
  }, [variant?.id, maxAdd]);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  setCurrency(club.currency);
  const stringingOk = !stringOn || (str.stringName.trim().length >= 2 && str.tension.trim().length >= 1);
  // You can only order from a club near you (see reach() on the server, which enforces it at checkout).
  const canOrder = !!loc && !!reach.data?.pickupOk;
  const farMsg = reachMessage(club, reach.data);

  const addToCart = (goToCart) => {
    if (!variant) return;
    add(slug, club.name, {
      variantId: variant.id, qty, name: product.name, brand: product.brand, options: optText(variant.options), priceCents: variant.priceCents,
      maxStock: available,
      stringing: stringOn ? { stringName: str.stringName.trim(), tension: str.tension.trim(), ...(str.stringVariantId && { stringVariantId: str.stringVariantId }) } : undefined,
      stringingCents: stringOn ? data.stringingPriceCents : 0
    });
    if (goToCart) nav('/cart'); else showToast('Added to cart');
  };

  return (
    <>
      <div className="stack" style={{ gap: 16 }}>
      <div className="split split-11">
        {product.images?.length ? (
          <div className="gallery">
            <div className="gallery-main"><img src={assetUrl((product.images[shot] || product.images[0]).url)} alt={`${product.brand || ''} ${product.name}`.trim()} />{data.sale && <span className="sale-tag">{data.sale}</span>}</div>
            {product.images.length > 1 && <div className="gallery-thumbs">{product.images.map((im, i) => <button type="button" key={im.id} className={i === shot ? 'on' : ''} aria-label={`Photo ${i + 1}`} onClick={() => setShot(i)}><img src={assetUrl(im.url)} alt="" /></button>)}</div>}
          </div>
        ) : <div className="pimg big" data-sport={product.sport} style={{ borderRadius: 18 }}><Gear product={product} />{data.sale && <span className="sale-tag">{data.sale}</span>}</div>}
        <div className="stack" style={{ gap: 16 }}>
          <div className="stack" style={{ gap: 4 }}>
            <span className="muted">{[product.brand, product.model && product.model !== product.name ? product.model : null, product.sport, product.category].filter(Boolean).join(' · ')}</span>
            <h1>{product.name}</h1>
            <span style={{ fontSize: 22, fontWeight: 600 }}>{variant ? money(variant.priceCents) : '—'}</span>
          </div>
          {optionNames.map((name) => (
            <div key={name} className="stack" style={{ gap: 8 }}>
              <span className="small">{titleCase(name)}: <strong>{pick[name] || 'choose'}</strong></span>
              <div className="row" style={{ gap: 8 }}>
                {valuesFor(name).map((val) => {
                  const v = matches({ ...pick, [name]: val });
                  const out = !v || v.stock <= 0;
                  return <button key={val} className={'opt ' + (pick[name] === val ? 'on ' : '') + (out ? 'na' : '')} aria-pressed={pick[name] === val} onClick={() => setPick({ ...pick, [name]: val })}>{val}</button>;
                })}
              </div>
            </div>
          ))}
          <span className={'small ' + (available > 0 ? '' : 'muted')} style={{ color: available > 0 && available <= 3 ? 'var(--warn-ink)' : undefined }}>
            {!variant ? 'That combination isn’t stocked' : available <= 0 ? 'Out of stock right now' : available <= 3 ? `Only ${available} left` : 'In stock, ready to go'}
          </span>

          {!loc && <div className="banner info">Set your location to see if you can order this. <button type="button" className="linkbtn" onClick={openPicker}>Set location</button></div>}
          {farMsg && <div className="banner">{farMsg} {pickup.data?.options?.length > 0 ? 'Clubs near you that stock it are listed below.' : 'No club near you has it in stock yet.'}</div>}
          <div className="stack" style={{ gap: 8 }}>
            <h3>How do you want it?</h3>
            <div className="chips">
              <button className={'chip ' + (fulfil === 'PICKUP' ? 'on' : '')} aria-pressed={fulfil === 'PICKUP'} onClick={() => setFulfil('PICKUP')}>Pick up</button>
              <button className={'chip ' + (fulfil === 'SHIP' ? 'on' : '')} aria-pressed={fulfil === 'SHIP'} onClick={() => setFulfil('SHIP')}>Deliver to me</button>
            </div>
            {fulfil === 'SHIP' && reach.data?.pickupOk && !reach.data?.deliveryOk && <span className="small" style={{ color: 'var(--warn-ink)' }}>{reach.data.status?.deliveryReason || `Same-day delivery from ${club.name} only reaches ${dist(club.deliveryRadiusMi, club.country)}; you’re about ${dist(reach.data.distanceMi, club.country, 0)} away.`} Choose pickup instead.</span>}
            {fulfil === 'PICKUP' && loc && (
              !pickup.data ? <Loading what="Finding clubs that have it" /> : (
                pickup.data.options.length === 0 ? <span className="small muted">No club within {reachText(club.country)} of you has this in stock.</span> :
                <Field label={pickup.data.usingFavorites ? 'Pick up at, from your clubs' : 'Pick up at, near you'}>
                  <select
                    value={slug}
                    onChange={(e) => {
                      const opt = pickup.data.options.find((o) => o.club.slug === e.target.value);
                      if (opt) nav(`/store/${opt.club.slug}/p/${opt.productId}`);
                    }}
                  >
                    {reach.data?.pickupOk && !pickup.data.options.some((o) => o.club.slug === slug) && <option value={slug}>{club.name}</option>}
                    {pickup.data.options.map((o) => (
                      <option key={o.club.slug} value={o.club.slug}>
                        {o.club.name}{o.distanceMi != null ? ` · ${dist(o.distanceMi, o.club.country)}` : ''} · {o.atPickup > 0 ? `${o.atPickup} in stock` : (locationsOn ? 'out of stock today' : 'out of stock')}
                      </option>
                    ))}
                  </select>
                </Field>
              )
            )}
          </div>

          {fulfil === 'PICKUP' && club.addressLine && <div className="small muted">Collect from {club.name}: {club.addressLine}{club.phone ? ' · ' + club.phone : ''}</div>}
          {product.allowStringing && data.stringingPriceCents != null && (
            <div className="card pad stack" style={{ gap: 10 }}>
              <label className="check"><input type="checkbox" checked={stringOn} onChange={(e) => setStringOn(e.target.checked)} /><strong>String it for me</strong><span className="muted">+{money(data.stringingPriceCents)} · ready next day</span></label>
              {stringOn && (
                <div className="grid g2" style={{ gap: 10 }}>
                  <Field label="String">
                    {data.strings.length > 0 ? (
                      <select value={str.stringVariantId} onChange={(e) => { const s = data.strings.find((x) => x.id === e.target.value); setStr({ ...str, stringVariantId: e.target.value, stringName: s ? s.name : '' }); }}>
                        <option value="">Choose a string</option>
                        {data.strings.map((s) => <option key={s.id} value={s.id}>{s.name}{s.unit === 'm' ? ` (${s.stock} m)` : ''}</option>)}
                      </select>
                    ) : (
                      <input value={str.stringName} placeholder="e.g. Yonex BG80 / shop recommendation" onChange={(e) => setStr({ ...str, stringVariantId: '', stringName: e.target.value })} />
                    )}
                  </Field>
                  <Field label="Tension"><input value={str.tension} placeholder="e.g. 26 lbs" onChange={(e) => setStr({ ...str, tension: e.target.value })} /></Field>
                  <span className="small muted" style={{ gridColumn: '1 / -1' }}>Strung racquets can’t be returned.</span>
                </div>
              )}
            </div>
          )}
          <div className="row">
            <div className="row" style={{ gap: 6 }}>
              <button className="qty" aria-label="Decrease" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
              <span className="mono" aria-live="polite">{qty}</span>
              <button className="qty" aria-label="Increase" onClick={() => setQty(Math.min(20, Math.max(1, available - inCart), qty + 1))}>+</button>
            </div>
            <button className="btn primary big" style={{ flex: 1 }} disabled={!canOrder || !variant || available - inCart < qty || !stringingOk} onClick={() => addToCart(false)}>Add to cart</button>
            <button className="btn big" disabled={!canOrder || !variant || available - inCart < qty || !stringingOk} onClick={() => addToCart(true)}>Buy now</button>
          </div>
          {(() => {
            const labelMap = Object.fromEntries((product.template?.attributes || []).map((a) => [a.key, a.label]));
            const specs = [
              ...(product.brand ? [['Brand', product.brand]] : []),
              ...(product.model ? [['Model', product.model]] : []),
              ...Object.entries(product.attributes || {})
                .filter(([, v]) => v)
                .map(([k, v]) => [k === 'level' ? 'Player level' : (labelMap[k] || titleCase(k.replace(/([A-Z])/g, ' $1'))), v])
            ];
            return specs.length > 0 && (
              <div>{specs.map(([label, val]) => <div key={label} className="kv"><span className="muted">{label}</span><span>{val}</span></div>)}</div>
            );
          })()}
          <span className="small muted">Returns within {club.returnWindowDays} days if unused. Pickup is free. Same-day delivery is {money(club.shipFeeCents)} within {dist(club.deliveryRadiusMi, club.country)} of the club.</span>
        </div>
      </div>
      </div>
      {toast}
    </>
  );
}
