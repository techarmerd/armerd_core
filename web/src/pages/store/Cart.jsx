import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, post } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useLocation2, LocationGate, COUNTRIES, reachMessage } from '../../location.jsx';
import { useCart } from '../../cart.jsx';
import { Loading, ErrorBox, Empty, Field, useAction, useApi } from '../../components/ui.jsx';
import { ClubContact } from '../../components/ClubInfo.jsx';
import { useMarketplace } from '../../marketplace.jsx';
import { money, setCurrency } from '../../format.js';
import { dist } from '../../units.js';

// Loads each club's store info (tax, shipping, name) and current pickup-desk stock for the
// cart's lines. One cart can span several clubs; which club fulfils what is only decided here,
// at checkout — never while browsing.
function useCheckoutData(groups, loc) {
  const [byClub, setByClub] = useState({});
  const key = groups.map((g) => g.clubSlug + ':' + g.lines.map((l) => l.variantId).join(',')).join('|') + '@' + (loc ? loc.lat + ',' + loc.lng : '');
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const entries = await Promise.all(groups.map(async (g) => {
        try {
          const [store, availability, reach] = await Promise.all([
            api(`/store/${g.clubSlug}`),
            post(`/store/${g.clubSlug}/availability`, { variantIds: g.lines.map((l) => l.variantId) }),
            loc ? api(`/store/${g.clubSlug}/reach?lat=${loc.lat}&lng=${loc.lng}`) : Promise.resolve(null)
          ]);
          return [g.clubSlug, { store, availability, reach, error: null }];
        } catch (e) {
          return [g.clubSlug, { store: null, availability: null, reach: null, error: e.message }];
        }
      }));
      if (!cancelled) setByClub(Object.fromEntries(entries));
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return byClub;
}

export default function Cart() {
  const { user, memberships, refresh } = useAuth();
  const { loc } = useLocation2();
  const { modules: mods = {} } = useMarketplace();
  const locationsOn = !!mods.locations;
  const membersOn = !!mods.members;
  const { groups, setQty, removeClub } = useCart();
  const nav = useNavigate();
  const data = useCheckoutData(groups, loc);
  const [state, setState] = useState({}); // { [clubSlug]: { fulfilment, pickupEta, payment, address, link } }
  const act = useAction();
  const [placing, setPlacing] = useState(null);
  const addrs = useApi(user ? '/me/addresses' : null);
  const saved = addrs.data || [];
  const defAddr = saved.find((a) => a.isDefault) || saved[0];

  const blankGroup = () => ({
    fulfilment: 'PICKUP', pickupEta: 'TODAY', payment: 'CARD', useStoreCredit: false,
    address: defAddr ? { line1: defAddr.line1, city: defAddr.city, postcode: defAddr.postcode, country: defAddr.country } : { line1: '', city: loc?.city || '', postcode: loc?.postcode || '', country: loc?.country || '' },
    link: { memberNo: '', lastName: '' }
  });
  const get = (slug) => state[slug] || blankGroup();
  const set = (slug, patch) => setState((prev) => {
    const cur = prev[slug] || blankGroup();
    const next = typeof patch === 'function' ? patch(cur) : { ...cur, ...patch };
    return { ...prev, [slug]: next };
  });

  useEffect(() => {
    if (!defAddr) return;
    setState((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const [slug, gs] of Object.entries(prev)) {
        if (!gs._addrTouched && !gs.address?.line1) {
          next[slug] = { ...gs, address: { line1: defAddr.line1, city: defAddr.city, postcode: defAddr.postcode, country: defAddr.country } };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [defAddr?.id]);

  if (!groups.length) return <Empty>Your cart is empty. <Link to="/store">Keep shopping</Link></Empty>;
  if (!loc) return <LocationGate>We need to know where you are to check that these clubs can serve you. Orders only go to players near the venue.</LocationGate>;

  const qtyByVariant = (g) => g.lines.reduce((m, l) => { m[l.variantId] = (m[l.variantId] || 0) + l.qty; return m; }, {});
  const memberCreditFor = (slug) => memberships?.find((m) => m.club.slug === slug)?.storeCreditCents || 0;
  const totalsFor = (g) => {
    const d = data[g.clubSlug];
    if (!d?.store) return null;
    const gs = get(g.clubSlug);
    const goods = g.lines.reduce((s, l) => s + l.qty * (l.priceCents + (l.stringingCents || 0)), 0);
    const ship = gs.fulfilment === 'SHIP' ? d.store.club.shipFeeCents : 0;
    const disc = Math.min(gs.promo?.discountCents || 0, goods);
    const tax = Math.round(((goods - disc) * d.store.club.taxRateBps) / 10000);
    const beforeCredit = goods - disc + tax + ship;
    const availCredit = memberCreditFor(g.clubSlug);
    const credit = gs.useStoreCredit && availCredit > 0 ? Math.min(beforeCredit, availCredit) : 0;
    return { goods, ship, disc, tax, credit, total: beforeCredit - credit, currency: d.store.club.currency };
  };

  // Blocks placing the order until every club's group has a resolved fulfilment (no unresolved
  // same-day shortfall) and, for delivery, a complete address.
  const blocked = groups.some((g) => {
    const d = data[g.clubSlug];
    if (!d?.store) return true;
    if (d.store.club.minOrderCents && g.lines.reduce((s, l) => s + l.qty * (l.priceCents + (l.stringingCents || 0)), 0) - Math.min(get(g.clubSlug).promo?.discountCents || 0, 1e12) < d.store.club.minOrderCents) return true;
    if (!d.reach?.pickupOk) return true; // too far, or another country
    const gs = get(g.clubSlug);
    const qv = qtyByVariant(g);
    const cardsOff = d.reach?.status?.cardPayments === false;
    const canAccount = membersOn && !!memberships?.find((m) => m.club.slug === g.clubSlug)?.isMember;
    const t = totalsFor(g);
    const effPay = gs.fulfilment === 'SHIP' && gs.payment === 'PAY_AT_PICKUP' ? (cardsOff && canAccount ? 'ACCOUNT' : 'CARD') : gs.payment === 'ACCOUNT' && !canAccount ? 'CARD' : gs.payment;
    if (cardsOff && effPay === 'CARD' && t?.total > 0) return true;
    if (gs.fulfilment === 'SHIP') return !d.reach.deliveryOk || !gs.address.line1 || !gs.address.city || !gs.address.postcode || !gs.address.country;
    const short = g.lines.some((l) => qv[l.variantId] > (d.availability?.stock?.[l.variantId]?.atPickup ?? 0));
    return locationsOn ? (short && gs.pickupEta !== 'NEXT_DAY') : short;
  });

  const byCurrency = {};
  for (const g of groups) {
    const t = totalsFor(g);
    if (!t) continue;
    byCurrency[t.currency] = (byCurrency[t.currency] || 0) + t.total;
  }
  const currencyList = Object.entries(byCurrency);
  const grandTotal = currencyList.length === 1 ? currencyList[0][1] : 0;

  setCurrency(currencyList[0]?.[0] || 'INR');

  const linkMembership = (slug) => act.run(async () => {
    await post(`/store/${slug}/join`, get(slug).link);
    await refresh();
    set(slug, { payment: 'ACCOUNT' });
  });

  // Places one order per club, in order. Clubs that succeed drop out of the cart; if one fails,
  // the rest stay so nothing already-placed gets lost.
  const placeAll = () => act.run(async () => {
    const ids = [];
    for (const g of groups) {
      const gs = get(g.clubSlug);
      const d = data[g.clubSlug];
      const cardsOff = d?.reach?.status?.cardPayments === false;
      const canAccount = membersOn && !!memberships?.find((m) => m.club.slug === g.clubSlug)?.isMember;
      const paymentMethod = gs.fulfilment === 'SHIP' && gs.payment === 'PAY_AT_PICKUP' ? (cardsOff && canAccount ? 'ACCOUNT' : 'CARD') : gs.payment === 'ACCOUNT' && !canAccount ? 'CARD' : gs.payment;
      setPlacing(g.clubSlug);
      const pickupEta = locationsOn ? gs.pickupEta : 'TODAY';
      const anyLocation = locationsOn && (gs.fulfilment === 'SHIP' || pickupEta === 'NEXT_DAY');
      const r = await post(`/store/${g.clubSlug}/checkout`, {
        fulfilment: gs.fulfilment, paymentMethod, anyLocation, useStoreCredit: !!gs.useStoreCredit, location: { lat: loc.lat, lng: loc.lng },
        ...(gs.fulfilment === 'PICKUP' && { pickupEta }),
        ...(gs.fulfilment === 'SHIP' && { shipAddress: gs.address }),
        ...(gs.promoApplied && { promoCode: gs.promoApplied }),
        lines: g.lines.map((l) => ({ variantId: l.variantId, qty: l.qty, ...(l.stringing && { stringing: l.stringing }) }))
      });
      ids.push(r.id);
      // "Save this address" ticked at checkout: remember it for next time (best effort)
      if (gs.fulfilment === 'SHIP' && gs.saveAddr) { try { await post('/me/addresses', { ...gs.address, label: 'Home' }); } catch { /* the order is placed; a save failure shouldn't undo that */ } }
      removeClub(g.clubSlug);
    }
    setPlacing(null);
    await refresh();
    nav(ids.length === 1 ? '/me/orders/' + ids[0] : '/me/orders', { replace: true });
  });

  return (
    <>
      <div className="page-head"><h1>Checkout</h1></div>
      <div className="split split-13">
        <div className="stack">
          {groups.map((g) => (
            <ClubCheckoutGroup
              key={g.clubSlug} group={g} data={data[g.clubSlug]} state={get(g.clubSlug)}
              onChange={(patch) => set(g.clubSlug, patch)} saved={saved} onQty={setQty} onRemove={() => removeClub(g.clubSlug)} user={user} memberships={memberships}
              onLink={() => linkMembership(g.clubSlug)} linkBusy={act.busy} locationsOn={locationsOn} membersOn={membersOn}
            />
          ))}
        </div>
        <aside className="card pad stack">
          <h2>Order summary</h2>
          {groups.map((g) => {
            const t = totalsFor(g);
            if (!t) return <div key={g.clubSlug} className="small muted">Loading {g.clubName}…</div>;
            const gs = get(g.clubSlug);
            return (
              <div key={g.clubSlug} className="kv" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 2 }}>
                <div className="spread"><strong>{g.clubName}</strong><span>{money(t.total, t.currency)}</span></div>
                <span className="small muted">{gs.fulfilment === 'SHIP' ? 'Delivery' : (locationsOn && gs.pickupEta === 'NEXT_DAY') ? 'Next-day pickup' : locationsOn ? 'Pickup today' : 'Pickup at venue'}</span>
              </div>
            );
          })}
          {currencyList.length <= 1
            ? <div className="kv" style={{ fontSize: 18 }}><strong>Total</strong><strong>{money(grandTotal, currencyList[0]?.[0])}</strong></div>
            : currencyList.map(([cur, amt]) => <div key={cur} className="kv" style={{ fontSize: 16 }}><strong>Total ({cur})</strong><strong>{money(amt, cur)}</strong></div>)}
          <ErrorBox error={act.error} />
          {user ? (
            <button className="btn accent big" disabled={act.busy || blocked} onClick={placeAll}>
              {act.busy ? `Placing order at ${groups.find((g) => g.clubSlug === placing)?.clubName || '…'}` : groups.length > 1 ? `Place ${groups.length} orders${currencyList.length === 1 ? ' · ' + money(grandTotal, currencyList[0][0]) : ''}` : `Place order · ${money(grandTotal, currencyList[0]?.[0])}`}
            </button>
          ) : <Link className="btn primary big" to="/login?next=/cart">Sign in to check out</Link>}
        </aside>
      </div>
    </>
  );
}

function ClubCheckoutGroup({ group, data, state, saved = [], onChange, onQty, onRemove, user, memberships, onLink, linkBusy, locationsOn, membersOn }) {
  // The discount for this cart: any automatic sale, plus a coupon code if the player applied one.
  const linesKey = group.lines.map((l) => l.variantId + ':' + l.qty + ':' + (l.stringing ? 1 : 0)).join(',');
  useEffect(() => {
    let off = false;
    (async () => {
      try {
        const r = await post(`/store/${group.clubSlug}/promo-preview`, {
          lines: group.lines.map((l) => ({ variantId: l.variantId, qty: l.qty, hasStringing: !!l.stringing })),
          code: state.promoApplied || undefined
        });
        if (!off) onChange({ promo: r });
      } catch { /* the server checks again at checkout */ }
    })();
    return () => { off = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linesKey, state.promoApplied, group.clubSlug]);
  const member = memberships?.find((m) => m.club.slug === group.clubSlug);
  const canAccount = membersOn && !!member?.isMember;
  const cardsClosed = data?.reach?.status?.cardPayments === false;
  useEffect(() => {
    if (cardsClosed && state.fulfilment === 'PICKUP' && state.payment === 'CARD') onChange({ payment: 'PAY_AT_PICKUP' });
    else if (state.fulfilment === 'SHIP' && state.payment === 'PAY_AT_PICKUP') onChange({ payment: !cardsClosed ? 'CARD' : canAccount ? 'ACCOUNT' : 'CARD' });
  }, [cardsClosed, state.fulfilment, state.payment, canAccount]); // eslint-disable-line react-hooks/exhaustive-deps
  if (data?.error) return <section className="card pad stack"><h2>{group.clubName}</h2><ErrorBox error={data.error} /></section>;
  if (!data?.store) return <section className="card pad"><Loading what={`Checking ${group.clubName}`} /></section>;
  const { club } = data.store;
  const reach = data.reach;
  const farMsg = reachMessage(club, reach);

  const qv = group.lines.reduce((m, l) => { m[l.variantId] = (m[l.variantId] || 0) + l.qty; return m; }, {});
  const short = group.lines.filter((l) => qv[l.variantId] > (data.availability?.stock?.[l.variantId]?.atPickup ?? 0));
  const anyStockAnywhere = Object.entries(qv).every(([vid, q]) => (data.availability?.stock?.[vid]?.total ?? 0) >= q);
  const needsFallback = locationsOn && state.fulfilment === 'PICKUP' && short.length > 0 && state.pickupEta !== 'NEXT_DAY';
  const shortLocked = !locationsOn && state.fulfilment === 'PICKUP' && short.length > 0;

  const goods = group.lines.reduce((s, l) => s + l.qty * (l.priceCents + (l.stringingCents || 0)), 0);
  const ship = state.fulfilment === 'SHIP' ? club.shipFeeCents : 0;
  const disc = Math.min(state.promo?.discountCents || 0, goods);
  const tax = Math.round(((goods - disc) * club.taxRateBps) / 10000);
  const beforeCredit = goods - disc + tax + ship;
  const availCredit = member?.storeCreditCents || 0;
  const creditApplied = state.useStoreCredit && availCredit > 0 ? Math.min(beforeCredit, availCredit) : 0;
  const total = beforeCredit - creditApplied;
  const belowMin = club.minOrderCents && goods - disc < club.minOrderCents;
  const pay = state.payment === 'PAY_AT_PICKUP' && state.fulfilment === 'SHIP' ? 'CARD' : state.payment === 'ACCOUNT' && !canAccount ? 'CARD' : state.payment;

  const cardsOff = reach?.status?.cardPayments === false;
  const PAYMENTS = [
    ...(cardsOff ? [] : [['CARD', 'Card', 'Charged now']]),
    ...(membersOn ? [['ACCOUNT', 'Member account', canAccount ? `Added to your ${club.name} statement` : 'Link your membership first']] : []),
    ['PAY_AT_PICKUP', 'Pay at pickup', state.fulfilment === 'SHIP' ? 'Only for pickup orders' : 'Pay when you collect at the desk']
  ];

  return (
    <section className="card pad stack">
      <div className="spread">
        <h2>{club.name}</h2>
        <Link to={'/store/' + group.clubSlug} className="small">Browse this store</Link>
      </div>
      {group.lines.map((l) => (
        <div key={l.key} className="stack" style={{ gap: 4, paddingBottom: 10, borderBottom: '1px solid var(--line-soft)' }}>
          <div className="spread"><span style={{ fontWeight: 500 }}>{l.brand} {l.name}</span><span>{money(l.qty * l.priceCents)}</span></div>
          <span className="small muted">{l.options}</span>
          {l.stringing && <span className="small">Strung with {l.stringing.stringName} at {l.stringing.tension} · +{money(l.qty * l.stringingCents)}</span>}
          <div className="row" style={{ gap: 6 }}>
            <button className="qty" aria-label="Decrease" onClick={() => onQty(l.key, l.qty - 1)}>−</button>
            <span className="mono">{l.qty}</span>
            <button className="qty" aria-label="Increase" disabled={qv[l.variantId] >= Math.min(20, data.availability?.stock?.[l.variantId]?.total ?? 20)} onClick={() => onQty(l.key, l.qty + 1)}>+</button>
            <button type="button" className="linkbtn small" style={{ marginLeft: 8 }} onClick={() => onQty(l.key, 0)}>Remove</button>
          </div>
        </div>
      ))}

      {farMsg && (
        <div className="banner">{farMsg}
          <div className="row" style={{ marginTop: 10, gap: 8 }}><button className="btn small" onClick={onRemove}>Remove these items</button><Link className="btn small" to="/store">Shop clubs near me</Link></div>
        </div>
      )}
      <h3>How do you want it, from {club.name}?</h3>
      <div className="grid g2" style={{ gap: 10 }}>
        <button disabled={!reach?.pickupOk} style={{ opacity: reach?.pickupOk ? 1 : 0.55 }} className={'choice ' + (state.fulfilment === 'PICKUP' ? 'on' : '')} onClick={() => onChange({ fulfilment: 'PICKUP' })}>
          <strong>Pick up at the pro shop</strong><span className="sub">Free{club.addressLine ? ' · ' + club.addressLine : ' · we tell you when it’s ready'}</span>
        </button>
        <button disabled={!reach?.deliveryOk} style={{ opacity: reach?.deliveryOk ? 1 : 0.55 }} className={'choice ' + (state.fulfilment === 'SHIP' ? 'on' : '')} onClick={() => onChange({ fulfilment: 'SHIP' })}>
          <strong>Deliver to me</strong><span className="sub">{reach?.deliveryOk ? `${money(club.shipFeeCents, club.currency)} · same-day` : reach?.status?.deliveryReason ? reach.status.deliveryReason : reach?.inRange ? `Same-day delivery reaches ${dist(club.deliveryRadiusMi, club.country)} from the club` : 'Not available in your area'}</span>
        </button>
      </div>

      {shortLocked && (
        <div className="banner">
          {short.length === group.lines.length ? 'None of the items in this order have' : 'Some items in this order don’t have'} enough stock at {club.name} right now. Reduce the quantity or remove an item to continue.
        </div>
      )}
      {needsFallback && (
        <div className="banner">
          {short.length === group.lines.length ? 'Nothing in this order' : 'Part of this order'} isn’t on the shelf at {club.name} today, so it can’t be picked up right now.
          {!anyStockAnywhere && ' Even so, feel free to try — we’ll tell you if it truly can’t be filled.'}
          <div className="row" style={{ marginTop: 10, gap: 8 }}>
            <button className="btn small" onClick={() => onChange({ pickupEta: 'NEXT_DAY' })}>Next-day pickup instead</button>
            <button className="btn small" onClick={() => onChange({ fulfilment: 'SHIP' })}>Same-day delivery instead</button>
          </div>
        </div>
      )}
      {state.fulfilment === 'PICKUP' && !needsFallback && !shortLocked && (
        <span className="small" style={{ color: locationsOn && state.pickupEta === 'NEXT_DAY' ? 'var(--warn-ink)' : 'var(--muted)' }}>
          {!locationsOn
            ? `Everything here is in stock at ${club.name}, ready for pickup.`
            : state.pickupEta === 'NEXT_DAY'
              ? 'Reserved for next-day pickup — we’ll bring it to the desk.'
              : 'Everything here is on the shelf, ready for pickup today.'}
        </span>
      )}

      {state.fulfilment === 'PICKUP' && <ClubContact club={club} compact />}
      {state.fulfilment === 'SHIP' && saved.length > 0 && (
        <Field label="Use a saved address"><select value="" onChange={(e) => { const a = saved.find((x) => x.id === e.target.value); if (a) onChange({ address: { line1: a.line1, city: a.city, postcode: a.postcode, country: a.country } }); }}><option value="">Choose…</option>{saved.map((a) => <option key={a.id} value={a.id}>{a.label} · {a.line1}, {a.city}</option>)}</select></Field>
      )}
      {state.fulfilment === 'SHIP' && (
        <div className="grid g3" style={{ gap: 10 }}>
          <Field label="Street address"><input autoComplete="street-address" value={state.address.line1} onChange={(e) => onChange({ _addrTouched: true, address: { ...state.address, line1: e.target.value } })} /></Field>
          <Field label="City"><input autoComplete="address-level2" value={state.address.city} onChange={(e) => onChange({ _addrTouched: true, address: { ...state.address, city: e.target.value } })} /></Field>
          <Field label="ZIP / pincode"><input autoComplete="postal-code" value={state.address.postcode} onChange={(e) => onChange({ _addrTouched: true, address: { ...state.address, postcode: e.target.value } })} /></Field>
          <Field label="Country" hint="Must match the club’s country"><select autoComplete="country" value={state.address.country} onChange={(e) => onChange({ _addrTouched: true, address: { ...state.address, country: e.target.value } })}><option value="">Choose</option>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Field>
        </div>
      )}
      {state.fulfilment === 'SHIP' && state.address.line1 && !saved.some((a) => a.line1.toLowerCase() === state.address.line1.toLowerCase() && a.postcode.toLowerCase() === state.address.postcode.toLowerCase()) && (
        <label className="check"><input type="checkbox" checked={!!state.saveAddr} onChange={(e) => onChange({ saveAddr: e.target.checked })} />Save this address for next time</label>
      )}

      <h3>Payment for this order</h3>
      <div className={'grid ' + (PAYMENTS.length >= 3 ? 'g3' : PAYMENTS.length === 2 ? 'g2' : '')} style={{ gap: 10 }}>
        {PAYMENTS.map(([k, label, sub]) => {
          const disabled = (k === 'ACCOUNT' && !canAccount) || (k === 'PAY_AT_PICKUP' && state.fulfilment === 'SHIP');
          return <button key={k} disabled={disabled} className={'choice ' + (pay === k ? 'on' : '')} style={{ opacity: disabled ? 0.55 : 1 }} onClick={() => onChange({ payment: k })}><strong>{label}</strong><span className="sub">{sub}</span></button>;
        })}
      </div>
      {membersOn && user && !canAccount && (
        <div className="card pad stack" style={{ background: '#faf9f5', gap: 10 }}>
          <span className="small">Member at {club.name}? Link your membership to charge to your account.</span>
          <div className="row">
            <input className="input" style={{ flex: '1 1 130px', minWidth: 120 }} aria-label="Member number" placeholder="Member no." value={state.link.memberNo} onChange={(e) => onChange({ link: { ...state.link, memberNo: e.target.value } })} />
            <input className="input" style={{ flex: '1 1 140px', minWidth: 130 }} aria-label="Last name" placeholder="Last name" value={state.link.lastName} onChange={(e) => onChange({ link: { ...state.link, lastName: e.target.value } })} />
            <button className="btn" disabled={linkBusy || !state.link.memberNo || !state.link.lastName} onClick={onLink}>Link</button>
          </div>
        </div>
      )}
      {pay === 'CARD' && reach?.status?.demoPayments && <span className="small muted">Demo mode: card payments are approved by the mock provider.</span>}
      {cardsOff && <span className="small muted">Online card payment opens soon. For now, pay at the club when you collect.</span>}
      <div className="row" style={{ gap: 8 }}>
        <input className="input" style={{ flex: '1 1 160px', maxWidth: 220 }} aria-label="Promo code" placeholder="Promo code" value={state.promoInput ?? ''} onChange={(e) => onChange({ promoInput: e.target.value.toUpperCase() })} />
        <button className="btn small" disabled={!state.promoInput || state.promoInput === state.promoApplied} onClick={() => onChange({ promoApplied: state.promoInput })}>Apply</button>
        {state.promoApplied && <button className="linkbtn small" onClick={() => onChange({ promoApplied: '', promoInput: '' })}>Remove code</button>}
      </div>
      {state.promo?.error && <span className="small" style={{ color: 'var(--warn-ink)' }}>{state.promo.error}</span>}
      {state.promo?.label && !state.promo.error && <span className="small" style={{ color: 'var(--lime-ink)' }}>{state.promo.label} applied</span>}
      {belowMin && <div className="banner">{club.name} has a {money(club.minOrderCents)} minimum for online orders. Add {money(club.minOrderCents - (goods - disc))} more.</div>}
      <div className="kv"><span>Subtotal</span><span>{money(goods, club.currency)}</span></div>
      {disc > 0 && <div className="kv"><span>Discount{state.promo?.label ? ' (' + state.promo.label + ')' : ''}</span><span>−{money(disc, club.currency)}</span></div>}
      {ship > 0 && <div className="kv"><span>Delivery</span><span>{money(ship, club.currency)}</span></div>}
      <div className="kv"><span>Tax</span><span>{money(tax, club.currency)}</span></div>
      {availCredit > 0 && (
        <label className="check">
          <input type="checkbox" checked={!!state.useStoreCredit} onChange={(e) => onChange({ useStoreCredit: e.target.checked })} />
          <span>Use store credit ({money(availCredit, club.currency)} available)</span>
        </label>
      )}
      {creditApplied > 0 && <div className="kv" style={{ color: 'var(--lime-ink)' }}><span>Store credit applied</span><span>−{money(creditApplied, club.currency)}</span></div>}
      <div className="kv"><strong>Total for {club.name}</strong><strong>{money(total, club.currency)}</strong></div>
    </section>
  );
}
