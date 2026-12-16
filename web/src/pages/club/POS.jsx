import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api, assetUrl } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useClubApi } from '../../clubApi.js';
import { useMarketplace } from '../../marketplace.jsx';
import { useApi, Loading, ErrorBox, useAction, useToast, Modal, Field } from '../../components/ui.jsx';
import VenueAvailability from '../../components/VenueAvailability.jsx';
import { Mark } from '../../components/Logo.jsx';
import { money, optText, titleCase, setCurrency, toCents } from '../../format.js';

export default function POS() {
  const { clubId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { clubs } = useAuth();
  const { data: club, error: clubErr } = useApi('/clubs/' + clubId);
  const { data: products, reload } = useApi(`/clubs/${clubId}/products?service=1`);
  const capi = useClubApi(club);
  const [q, setQ] = useState('');
  const [sport, setSport] = useState('All');
  const [locationId, setLocationId] = useState('');
  const [cart, setCart] = useState([]);
  const [pendingJob, setPendingJob] = useState(null);
  const prefilledJobRef = useRef(null);
  const [member, setMember] = useState(null);
  const [memberQ, setMemberQ] = useState('');
  const [memberHits, setMemberHits] = useState([]);
  const [pay, setPay] = useState('CARD');
  const [useCredit, setUseCredit] = useState(false);
  const [stringFor, setStringFor] = useState(null);
  const [stringForm, setStringForm] = useState({ stringVariantId: '', stringName: '', tension: '', metres: 11 });
  const [discount, setDiscount] = useState({ mode: 'percent', value: '', reason: '' });
  const [discountOpen, setDiscountOpen] = useState(false);
  const [availCheck, setAvailCheck] = useState(null);
  const [done, setDone] = useState(null); // the sale just completed, for the receipt prompt
  const [heldOpen, setHeldOpen] = useState(false);
  const heldKey = 'armerd_pos_held_' + clubId;
  const readHeld = () => { try { return JSON.parse(localStorage.getItem(heldKey)) || []; } catch { return []; } };
  const [held, setHeld] = useState(readHeld);
  const saveHeld = (list) => { setHeld(list); try { localStorage.setItem(heldKey, JSON.stringify(list)); } catch { /* storage blocked */ } };
  const act = useAction();
  const [toast, showToast] = useToast();
  const { modules: mods = {} } = useMarketplace();
  const membersOn = !!mods.members;
  const locationsOn = !!mods.locations;

  const clubLocs = club?.locations || [];
  const visibleLocations = clubLocs;
  const assignedLocId = clubs.find((c) => c.id === clubId)?.venue?.locationId;
  const loc = (locationId && visibleLocations.some((l) => l.id === locationId)
    ? locationId
    : (assignedLocId && visibleLocations.some((l) => l.id === assignedLocId) ? assignedLocId : null)
    || (visibleLocations.find((l) => l.isDefault) || visibleLocations[0])?.id) || '';
  const variants = useMemo(() => (products || []).flatMap((p) => p.variants.map((v) => ({ ...v, product: p }))), [products]);
  const stringStock = useMemo(
    () => variants.filter((v) => !v.isService && (v.unit === 'm' || v.product.category?.toLowerCase().includes('string')) && (v.stock ?? 0) > 0),
    [variants]
  );
  const sports = ['All', 'Services', ...new Set((products || []).filter((p) => p.category !== 'Service').map((p) => p.sport))];
  const shown = variants.filter((v) => {
    if (!v.isService && v.product.sellPos === false) return false;
    if (sport === 'Services' && !v.isService) return false;
    if (sport !== 'All' && sport !== 'Services' && v.product.sport !== sport) return false;
    if (v.unit === 'm') return false;
    if (!q) return true;
    const s = q.toLowerCase();
    return v.product.name.toLowerCase().includes(s) || v.sku.toLowerCase().includes(s) || v.barcode === q || (v.product.brand || '').toLowerCase().includes(s) || (v.product.model || '').toLowerCase().includes(s);
  });

  const perLocation = club?.role === 'OWNER' && visibleLocations.length > 1 && loc;
  const stockAt = (v) => (v.isService ? Infinity : perLocation ? (v.stockByLocation?.[loc] ?? 0) : (v.stock ?? 0));
  const inCart = (id) => cart.filter((c) => c.variant.id === id).reduce((s, c) => s + c.qty, 0);
  const add = (v) => {
    if (inCart(v.id) >= stockAt(v)) return showToast('No more in stock');
    setCart((c) => {
      const i = c.findIndex((x) => x.variant.id === v.id && !x.stringing && x.customPriceCents == null);
      if (i >= 0) return c.map((x, j) => (j === i ? { ...x, qty: x.qty + 1 } : x));
      return [...c, { key: v.id + Date.now(), variant: v, qty: 1 }];
    });
  };
  const setQty = (key, qty) => setCart((c) => c.map((x) => (x.key === key ? { ...x, qty } : x)).filter((x) => x.qty > 0));
  const onScan = (e) => {
    if (e.key !== 'Enter') return;
    const hit = variants.find((v) => v.barcode === q || v.sku.toLowerCase() === q.toLowerCase());
    if (hit) { add(hit); setQ(''); }
  };

  const findMembers = async (text) => {
    setMemberQ(text);
    setMemberHits(text.length >= 2 ? await api(`/clubs/${clubId}/pos/members?q=${encodeURIComponent(text)}`) : []);
  };

  // Park the current sale on this device so the next customer can be served, then pick it up again.
  const hold = () => {
    saveHeld([...held, { id: Date.now(), at: new Date().toISOString(), member, discount, lines: cart.map((c) => ({ variantId: c.variant.id, qty: c.qty, stringing: c.stringing })) }]);
    setCart([]); setMember(null); setDiscount({ mode: 'percent', value: '', reason: '' });
    showToast('Sale held. Find it under Held sales.');
  };
  const resume = (h) => {
    const lines = h.lines.map((l) => ({ ...l, variant: variants.find((v) => v.id === l.variantId) })).filter((l) => l.variant);
    setCart(lines.map((l) => ({ key: l.variantId + Date.now() + Math.random(), variant: l.variant, qty: l.qty, stringing: l.stringing })));
    setMember(h.member || null); setDiscount(h.discount || { mode: 'percent', value: '', reason: '' });
    saveHeld(held.filter((x) => x.id !== h.id)); setHeldOpen(false);
  };

  const svc = variants.find((v) => v.sku === 'SVC-STRING');
  const qsJobId = searchParams.get('stringJobId') || '';
  useEffect(() => {
    if (!qsJobId || !products || prefilledJobRef.current === qsJobId) return;
    prefilledJobRef.current = qsJobId;
    const rawAmount = searchParams.get('amountCents');
    const parsedAmount = rawAmount != null && rawAmount !== '' && /^\d+$/.test(rawAmount) && Number(rawAmount) <= 100000000
      ? Number(rawAmount)
      : null;
    setPendingJob({
      id: qsJobId,
      customerName: searchParams.get('customerName') || '',
      racquet: searchParams.get('racquet') || '',
      stringName: searchParams.get('stringName') || '',
      tension: searchParams.get('tension') || '',
      amountCents: parsedAmount
    });
    if (svc) {
      setCart((c) => (c.some((x) => x.variant.id === svc.id)
        ? c.map((x) => (x.variant.id === svc.id ? { ...x, customPriceCents: parsedAmount ?? undefined } : x))
        : [...c, { key: svc.id + Date.now(), variant: svc, qty: 1, ...(parsedAmount != null && { customPriceCents: parsedAmount }) }]));
    }
  }, [qsJobId, products, svc, searchParams]);
  const linePriceCents = (c) => c.customPriceCents ?? c.variant.priceCents;
  const subtotal = cart.reduce((s, c) => s + c.qty * linePriceCents(c), 0) + cart.filter((c) => c.stringing).reduce((s, c) => s + c.qty * (svc?.priceCents || 0), 0);
  // A discount taken off before tax. Front desk is capped by the club's staff limit (the server enforces it too).
  const discountCents = !discount.value ? 0 : Math.min(subtotal, discount.mode === 'percent' ? Math.round((subtotal * Number(discount.value)) / 100) : toCents(discount.value));
  const tax = club ? Math.round(((subtotal - discountCents) * club.taxRateBps) / 10000) : 0;
  const total = subtotal - discountCents + tax;
  const creditApplied = useCredit && member?.storeCreditCents > 0 ? Math.min(total, member.storeCreditCents) : 0;
  const due = total - creditApplied;
  const staffCap = club?.role === 'OWNER' ? null : club?.maxStaffDiscountPct;
  const overCap = staffCap != null && subtotal > 0 && (discountCents / subtotal) * 100 > staffCap + 1e-9;

  const charge = () => act.run(async () => {
    const order = await capi.post('/pos/sale', {
      ...(loc && { locationId: loc }), membershipId: member?.id || null,
      ...(pendingJob && { stringJobId: pendingJob.id, ...(pendingJob.customerName && !member && { customerName: pendingJob.customerName }) }),
      paymentMethod: pay, useStoreCredit: creditApplied > 0,
      ...(discountCents > 0 && { discount: discount.mode === 'percent' ? { percent: Number(discount.value), reason: discount.reason || 'Discount' } : { cents: discountCents, reason: discount.reason || 'Discount' } }),
      lines: cart.map((c) => ({
        variantId: c.variant.id,
        qty: c.qty,
        ...(c.customPriceCents != null && { unitCents: c.customPriceCents }),
        stringing: c.stringing
      }))
    });
    setCart([]); setMember(null); setPendingJob(null);
    if (qsJobId) setSearchParams({}, { replace: true });
    setUseCredit(false); setMemberQ(''); setMemberHits([]); setDiscount({ mode: 'percent', value: '', reason: '' }); setPay('CARD');
    setDone(order);
    reload();
  });

  if (clubErr) return <div className="main"><ErrorBox error={clubErr} /></div>;
  if (!club || !products) return <Loading what="Opening the register" />;
  setCurrency(club.currency);
  if (visibleLocations.length === 0) {
    return (
      <div className="main">
        <div className="card pad stack" style={{ maxWidth: 520, margin: '40px auto' }}>
          <h2>No venues added yet</h2>
          <span className="muted">Add a venue under Team &amp; settings before taking POS payments or managing venue stock.</span>
          <div className="row">
            {club.role === 'OWNER' && <Link className="btn primary" to={`/club/${clubId}/team`}>Add venues</Link>}
            <Link className="btn" to={`/club/${clubId}`}>Back to overview</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pos">
      <section className="pos-left">
        <div className="row">
          <Link to={'/club/' + clubId} className="brand" style={{ color: 'var(--ink)', padding: 0 }}><Mark className="mark" style={{ color: 'var(--ink)' }} />POS</Link>
          <span className="muted small">{club.name}{club.myVenue ? ` · ${club.myVenue.name}` : ''}</span>
          {club.role === 'OWNER' && visibleLocations.length > 0 && (
            <label className="row small" style={{ marginLeft: 'auto' }}>Venue
              <select className="input" style={{ width: 'auto', minHeight: 36 }} value={loc} onChange={(e) => setLocationId(e.target.value)}>
                {visibleLocations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </label>
          )}
        </div>
        <input className="input" style={{ minHeight: 52 }} autoFocus placeholder="Scan a barcode or search products and SKUs" aria-label="Scan or search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onScan} />
        <div className="chips">{sports.map((s) => <button key={s} className={'chip ' + (sport === s ? 'on' : '')} onClick={() => setSport(s)}>{s}</button>)}</div>
        <div className="tiles">
          {shown.map((v) => {
            const left = stockAt(v) - inCart(v.id);
            if (!v.isService && left <= 0) {
              return (
                <div key={v.id} className="tile tile-out">
                  <span style={{ fontWeight: 600, lineHeight: 1.3 }}>{v.product.name}</span>
                  <span className="spread small"><span className="muted">{optText(v.options) || v.sku}</span><strong>{money(v.priceCents)}</strong></span>
                  <div className="stack" style={{ gap: 2, alignItems: 'flex-start' }}>
                    <span className="small muted">{(locationsOn || perLocation) ? 'Out of stock here' : 'Out of stock'}</span>
                    <button
                      type="button"
                      className="linkbtn small"
                      onClick={() => setAvailCheck({ productId: v.product.id, variantId: v.id, title: `${v.product.name}${optText(v.options) ? ' · ' + optText(v.options) : ''}` })}
                    >
                      Check availability
                    </button>
                  </div>
                </div>
              );
            }
            return (
              <button key={v.id} className="tile" onClick={() => add(v)}>
                <span style={{ fontWeight: 600, lineHeight: 1.3 }}>{v.product.name}</span>
                <span className="spread small"><span className="muted">{optText(v.options) || (v.isService ? 'Service' : v.sku)}</span><strong>{money(v.priceCents)}</strong></span>
                {!v.isService && <span className="small muted">{left + ((locationsOn || perLocation) ? ' here' : ' left')}</span>}
              </button>
            );
          })}
        </div>
      </section>
      <button type="button" className="pos-cartbar" hidden={!cart.length} onClick={() => document.getElementById('pos-cart')?.scrollIntoView({ behavior: 'smooth' })}>
        <span>{cart.reduce((s, c) => s + c.qty, 0)} item{cart.reduce((s, c) => s + c.qty, 0) === 1 ? '' : 's'}</span><strong>{money(total)}</strong><span>View sale ↓</span>
      </button>
      <aside className="pos-right" id="pos-cart">
        {membersOn && (member ? (
          <div className="stack" style={{ gap: 6, padding: 12, borderRadius: 12, background: 'var(--lime-soft)' }}>
            <div className="spread">
              <div className="stack" style={{ gap: 2 }}><strong>{member.name} · {member.memberNo}</strong><span className="small" style={{ color: 'var(--lime-ink)' }}>{member.storeCreditCents > 0 ? `Store credit: ${money(member.storeCreditCents)} available` : 'Member linked · no store credit'}</span></div>
              <button className="btn small" onClick={() => { setMember(null); setUseCredit(false); }}>Remove</button>
            </div>
            {member.storeCreditCents > 0 && (
              <label className="check small"><input type="checkbox" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} />Use store credit ({money(member.storeCreditCents)} available)</label>
            )}
          </div>
        ) : (
          <div className="stack" style={{ gap: 6 }}>
            <input className="input" placeholder="Attach member (name or number)" aria-label="Find member" value={memberQ} onChange={(e) => findMembers(e.target.value)} />
            {memberHits.map((m) => <button key={m.id} className="listrow" style={{ padding: '8px 10px' }} onClick={() => { setMember(m); setMemberHits([]); }}><span>{m.name}</span><span className="mono small">{m.memberNo}</span></button>)}
          </div>
        ))}
        <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          {pendingJob && (
            <div className="banner info" style={{ marginBottom: 10 }}>
              <div className="spread" style={{ gap: 8 }}>
                <span className="small">
                  <strong>Stringing payment:</strong> {pendingJob.customerName} · {pendingJob.racquet} ({pendingJob.stringName}{pendingJob.tension ? ` · ${pendingJob.tension}` : ''})
                  {pendingJob.amountCents != null ? ` · Manual amount ${money(pendingJob.amountCents)}` : ''}
                </span>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => {
                    setPendingJob(null);
                    setCart((c) => c.map((x) => (x.customPriceCents != null ? { ...x, customPriceCents: undefined } : x)));
                    if (qsJobId) setSearchParams({}, { replace: true });
                  }}
                >
                  Clear
                </button>
              </div>
            </div>
          )}
          {cart.length === 0 && <div className="empty">Tap a product or scan to start a sale</div>}
          {cart.map((c) => (
            <div key={c.key} className="stack" style={{ gap: 4, padding: '10px 0', borderBottom: '1px solid var(--line-soft)' }}>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <div className="stack" style={{ gap: 2, flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  <span style={{ fontWeight: 500 }}>{c.variant.product.name}</span>
                  <span className="small muted">{optText(c.variant.options) || (c.customPriceCents != null ? 'Manual stringing amount' : '')}</span>
                </div>
                <button className="qty" aria-label="Decrease" onClick={() => setQty(c.key, c.qty - 1)}>−</button>
                <span className="mono">{c.qty}</span>
                <button className="qty" aria-label="Increase" onClick={() => (inCart(c.variant.id) < stockAt(c.variant) ? setQty(c.key, c.qty + 1) : showToast('No more in stock'))}>+</button>
                <strong style={{ width: 72, textAlign: 'right' }}>{money(c.qty * linePriceCents(c))}</strong>
              </div>
              {c.stringing
                ? <span className="small">Stringing: {c.stringing.stringName} at {c.stringing.tension} · +{money(svc?.priceCents || 0)}</span>
                : c.variant.product.allowStringing && svc && <button className="linkbtn small" style={{ alignSelf: 'flex-start' }} onClick={() => { setStringFor(c.key); setStringForm({ stringVariantId: '', stringName: '', tension: '', metres: 11 }); }}>Add stringing</button>}
            </div>
          ))}
          {pay === 'UPI' && due > 0 && (
            <div className="card pad stack" style={{ marginTop: 'auto', alignItems: 'center', textAlign: 'center', gap: 8, background: '#faf9f5' }}>
              <span className="small" style={{ fontWeight: 600 }}>Scan to pay {money(due)} via UPI</span>
              {club.upiQrUrl ? (
                <img
                  src={assetUrl(club.upiQrUrl)}
                  alt={`${club.name} UPI QR scanner`}
                  style={{ width: 176, height: 176, maxWidth: '100%', objectFit: 'contain', background: '#fff', padding: 6, borderRadius: 10, border: '1px solid var(--line)' }}
                />
              ) : (
                <span className="small muted">
                  No UPI scanner uploaded yet.{club.role === 'OWNER' ? ' Upload it in Team & settings.' : ' Ask the club admin to upload it in Team & settings.'}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="stack" style={{ gap: 4, fontSize: 14 }}>
          <div className="spread"><span>Subtotal</span><span>{money(subtotal)}</span></div>
          {discountCents > 0 && <div className="spread" style={{ color: 'var(--lime-ink)' }}><span>Discount{discount.reason ? ' (' + discount.reason + ')' : ''}</span><span>−{money(discountCents)}</span></div>}
          <div className="spread"><span>Tax {(club.taxRateBps / 100).toFixed(2)}%</span><span>{money(tax)}</span></div>
          {creditApplied > 0 && <div className="spread" style={{ color: 'var(--lime-ink)' }}><span>Store credit</span><span>−{money(creditApplied)}</span></div>}
          <div className="spread" style={{ fontFamily: 'var(--display)', fontSize: 22, fontWeight: 700 }}><span>{creditApplied > 0 ? 'Amount due' : 'Total'}</span><span>{money(due)}</span></div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn small" disabled={!cart.length} onClick={() => setDiscountOpen(true)}>{discountCents > 0 ? 'Edit discount' : 'Add discount'}</button>
          <button className="btn small" disabled={!cart.length} onClick={hold}>Hold sale</button>
          <button className="btn small" onClick={() => setHeldOpen(true)}>Held sales{held.length ? ` (${held.length})` : ''}</button>
        </div>
        <div className="grid g3" style={{ gap: 8 }}>
          {['CARD', 'CASH', 'UPI'].map((m) => (
            <button key={m} className={'choice ' + (pay === m ? 'on' : '')} style={{ alignItems: 'center' }} disabled={due === 0} onClick={() => setPay(m)}>{titleCase(m)}</button>
          ))}
        </div>
        <ErrorBox error={act.error} />
        <button className="btn accent big" disabled={!cart.length || act.busy || overCap} onClick={charge}>
          {act.busy ? 'Processing…' : due === 0 && creditApplied > 0 ? 'Complete with store credit' : pay === 'CARD' ? `Charge ${money(due)} on reader` : pay === 'CASH' ? `Take cash ${money(due)}` : `Confirm UPI ${money(due)}`}
        </button>
        {overCap && <span className="small" style={{ color: 'var(--warn-ink)' }}>Front desk can discount up to {staffCap}%. Ask the club admin for more.</span>}
      </aside>
      <Modal open={!!stringFor} onClose={() => setStringFor(null)} title="Add stringing">
        {stringStock.length > 0 && (
          <Field label="String from stock" hint="Leave as custom if player brought their own">
            <select value={stringForm.stringVariantId} onChange={(e) => {
              const sv = stringStock.find((x) => x.id === e.target.value);
              setStringForm({ ...stringForm, stringVariantId: e.target.value, stringName: sv ? sv.product.name : stringForm.stringName, metres: sv ? (sv.unit === 'm' ? 11 : 1) : 0 });
            }}>
              <option value="">Player’s own / custom</option>
              {stringStock.map((s) => <option key={s.id} value={s.id}>{s.product.name} {optText(s.options)} ({s.stock} {s.unit === 'm' ? 'm' : 'left'})</option>)}
            </select>
          </Field>
        )}
        <Field label="String"><input value={stringForm.stringName} onChange={(e) => setStringForm({ ...stringForm, stringName: e.target.value })} placeholder="Yonex BG80" /></Field>
        <Field label="Tension"><input value={stringForm.tension} onChange={(e) => setStringForm({ ...stringForm, tension: e.target.value })} placeholder="26 lbs" /></Field>
        <button className="btn primary" disabled={!stringForm.stringName || !stringForm.tension} onClick={() => {
          const payload = { stringName: stringForm.stringName, tension: stringForm.tension, ...(stringForm.stringVariantId && { stringVariantId: stringForm.stringVariantId, metres: Number(stringForm.metres) || 11 }) };
          setCart((c) => c.map((x) => (x.key === stringFor ? { ...x, stringing: payload } : x)));
          setStringFor(null);
        }}>Add to sale</button>
      </Modal>
      <Modal open={discountOpen} onClose={() => setDiscountOpen(false)} title="Discount this sale">
        <div className="stack" style={{ gap: 12 }}>
          <div className="chips"><button className={'chip ' + (discount.mode === 'percent' ? 'on' : '')} onClick={() => setDiscount({ ...discount, mode: 'percent' })}>Percent</button><button className={'chip ' + (discount.mode === 'amount' ? 'on' : '')} onClick={() => setDiscount({ ...discount, mode: 'amount' })}>Amount ({club.currency})</button></div>
          <Field label={discount.mode === 'percent' ? 'Percent off' : 'Amount off'} hint={staffCap != null ? `Front desk limit: ${staffCap}%` : 'No limit for the club admin'}><input className="input" inputMode="decimal" autoFocus value={discount.value} onChange={(e) => setDiscount({ ...discount, value: e.target.value })} /></Field>
          <Field label="Reason"><input className="input" value={discount.reason} maxLength={60} placeholder="Staff, loyalty, damaged box…" onChange={(e) => setDiscount({ ...discount, reason: e.target.value })} /></Field>
          {overCap && <span className="small" style={{ color: 'var(--warn-ink)' }}>That’s over your {staffCap}% limit.</span>}
          <div className="row"><button className="btn primary" onClick={() => setDiscountOpen(false)}>Apply</button><button className="btn" onClick={() => { setDiscount({ mode: 'percent', value: '', reason: '' }); setDiscountOpen(false); }}>Remove discount</button></div>
        </div>
      </Modal>
      <Modal open={heldOpen} onClose={() => setHeldOpen(false)} title="Held sales">
        <div className="stack" style={{ gap: 8, minWidth: 'min(420px, 80vw)' }}>
          <span className="small muted">Held on this device only.</span>
          {held.length === 0 && <span className="muted">Nothing on hold.</span>}
          {held.map((h) => (
            <div key={h.id} className="kv"><span>{h.lines.reduce((s, l) => s + l.qty, 0)} item{h.lines.reduce((s, l) => s + l.qty, 0) === 1 ? '' : 's'}{h.member ? ' · ' + h.member.name : ''} · {new Date(h.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>
              <span className="row" style={{ gap: 6 }}><button className="btn small primary" disabled={cart.length > 0} onClick={() => resume(h)}>{cart.length ? 'Finish current sale first' : 'Resume'}</button><button className="btn small danger" onClick={() => saveHeld(held.filter((x) => x.id !== h.id))}>Discard</button></span></div>
          ))}
        </div>
      </Modal>
      <Modal open={!!done} onClose={() => setDone(null)} title="Sale complete">
        {done && (
          <div className="stack" style={{ gap: 12, minWidth: 'min(380px, 80vw)' }}>
            <strong style={{ fontSize: 20 }}>{done.number} · {money(done.totalCents)}</strong>
            <span className="muted">{done.paymentRef === 'store_credit' ? 'Paid with store credit' : done.paymentMethod === 'UPI' ? 'Paid by UPI' : done.paymentMethod === 'CASH' ? 'Paid by cash' : done.paymentMethod === 'CARD' ? 'Paid by card' : 'Paid'}{done.discountCents ? ` · ${money(done.discountCents)} discount` : ''}</span>
            <div className="row"><a className="btn primary" href={`/club/${clubId}/receipt/${done.id}`} target="_blank" rel="noreferrer">Print receipt</a><button className="btn" onClick={() => setDone(null)}>New sale</button></div>
          </div>
        )}
      </Modal>
      <Modal open={!!availCheck} onClose={() => setAvailCheck(null)} title={availCheck ? `Availability · ${availCheck.title}` : ''}>
        {availCheck && (
          <VenueAvailability
            clubId={clubId}
            productId={availCheck.productId}
            variantId={availCheck.variantId}
            excludeLocationId={perLocation ? loc : undefined}
          />
        )}
      </Modal>
      {toast}
    </div>
  );
}
