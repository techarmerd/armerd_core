import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, post, del, setToken } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { COUNTRIES } from '../../location.jsx';
import { useApi, Loading, ErrorBox, Field, useAction, useToast, Pill, StatusPill } from '../../components/ui.jsx';
import { PasswordField } from '../auth/Login.jsx';
import { Tabs } from '../admin/adminKit.jsx';
import { money, when, titleCase, setCurrency } from '../../format.js';
import { useMarketplace } from '../../marketplace.jsx';

export default function Account() {
  const { user } = useAuth();
  const { modules: mods = {} } = useMarketplace();
  const membersOn = !!mods.members;
  const TABS = [['profile', 'Profile'], ['security', 'Password'], ['addresses', 'Addresses'], ['notifications', 'Notifications'], ['clubs', membersOn ? 'Clubs & membership' : 'Clubs']];
  const [params, setParams] = useSearchParams();
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'profile';
  return (
    <>
      <div className="page-head"><div><h1>{user.name}</h1><span className="muted">{user.email}{user.phone ? ' · ' + user.phone : ''}</span></div></div>
      <Tabs value={tab} onChange={(k) => setParams(k === 'profile' ? {} : { tab: k })} tabs={TABS} />
      {tab === 'profile' && <Profile />}
      {tab === 'security' && <Security />}
      {tab === 'addresses' && <Addresses />}
      {tab === 'notifications' && <Notifications />}
      {tab === 'clubs' && <Clubs />}
    </>
  );
}

// ---------------------------------------------------------------- profile
function Profile() {
  const { user, refresh } = useAuth();
  const [f, setF] = useState({ name: user.name || '', phone: user.phone || '' });
  const [mail, setMail] = useState({ email: '', password: '' });
  const save = useAction();
  const email = useAction();
  const [toast, showToast] = useToast();
  return (
    <>
      <section className="card pad stack" style={{ maxWidth: 560 }}>
        <h2>Your details</h2>
        <Field label="Name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Mobile" hint="Used for pickup and stringing texts, if you turn them on"><input type="tel" autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <ErrorBox error={save.error} />
        <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={save.busy || f.name.trim().length < 2} onClick={() => save.run(async () => { await api('/me/profile', { method: 'PATCH', body: { name: f.name, phone: f.phone || null } }); await refresh(); showToast('Saved'); })}>Save</button>
      </section>
      <section className="card pad stack" style={{ maxWidth: 560 }}>
        <h2>Email address</h2>
        <span className="muted small">You sign in with <strong>{user.email}</strong>. To change it, enter the new address and your password.</span>
        <Field label="New email"><input type="email" autoComplete="email" value={mail.email} onChange={(e) => setMail({ ...mail, email: e.target.value })} /></Field>
        <PasswordField label="Your password" autoComplete="current-password" value={mail.password} onChange={(e) => setMail({ ...mail, password: e.target.value })} />
        <ErrorBox error={email.error} />
        <button className="btn" style={{ alignSelf: 'flex-start' }} disabled={email.busy || !mail.email || !mail.password} onClick={() => email.run(async () => { const r = await post('/me/email', mail); if (r?.token) setToken(r.token); setMail({ email: '', password: '' }); await refresh(); showToast('Email updated'); })}>Change email</button>
      </section>
      {toast}
    </>
  );
}

// ---------------------------------------------------------------- password
function Security() {
  const [f, setF] = useState({ currentPassword: '', newPassword: '', again: '' });
  const act = useAction();
  const [toast, showToast] = useToast();
  const mismatch = f.again && f.newPassword !== f.again;
  return (
    <section className="card pad stack" style={{ maxWidth: 560 }}>
      <h2>Change your password</h2>
      <PasswordField label="Current password" autoComplete="current-password" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} />
      <PasswordField label="New password" hint="At least 8 characters" minLength={8} autoComplete="new-password" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} />
      <PasswordField label="New password again" autoComplete="new-password" value={f.again} onChange={(e) => setF({ ...f, again: e.target.value })} />
      {mismatch && <span className="small" style={{ color: 'var(--warn-ink)' }}>The two new passwords don’t match.</span>}
      <ErrorBox error={act.error} />
      <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={act.busy || !f.currentPassword || f.newPassword.length < 8 || f.newPassword !== f.again} onClick={() => act.run(async () => { const r = await post('/me/password', { currentPassword: f.currentPassword, newPassword: f.newPassword }); if (r?.token) setToken(r.token); setF({ currentPassword: '', newPassword: '', again: '' }); showToast('Password changed'); })}>Change password</button>
      {toast}
    </section>
  );
}

// ---------------------------------------------------------------- addresses
const BLANK = { label: 'Home', line1: '', city: '', postcode: '', country: (/^en-(US|GB|CA|AU)/i.test(navigator.language || '') ? navigator.language.slice(3, 5).toUpperCase() : 'IN'), isDefault: false };
function Addresses() {
  const { data, error, reload } = useApi('/me/addresses');
  const [form, setForm] = useState(null); // null | {id?, ...fields}
  const act = useAction();
  const [toast, showToast] = useToast();
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = () => act.run(async () => {
    const { id, ...body } = form;
    if (id) await api('/me/addresses/' + id, { method: 'PATCH', body }); else await post('/me/addresses', body);
    setForm(null); showToast('Address saved'); await reload();
  });
  return (
    <>
      <section className="card pad stack" style={{ maxWidth: 720 }}>
        <div className="spread"><h2>Delivery addresses</h2>{!form && <button className="btn" onClick={() => setForm({ ...BLANK })}>Add an address</button>}</div>
        <span className="muted small">Same-day delivery only reaches addresses near the club, in the club’s country. Saved addresses fill in at checkout.</span>
        {data.length === 0 && !form && <span className="muted">No saved addresses yet.</span>}
        {data.map((a) => (
          <div key={a.id} className="listrow" style={{ cursor: 'default', borderBottom: '1px solid var(--line-soft)' }}>
            <span className="stack" style={{ gap: 2 }}><strong>{a.label} {a.isDefault && <Pill tone="lime">Default</Pill>}</strong><span className="muted small">{a.line1}, {a.city} {a.postcode}, {a.country}</span></span>
            <span className="row" style={{ gap: 6 }}>
              {!a.isDefault && <button className="btn small" onClick={() => act.run(async () => { await api('/me/addresses/' + a.id, { method: 'PATCH', body: { isDefault: true } }); await reload(); })}>Make default</button>}
              <button className="btn small" onClick={() => setForm({ ...a })}>Edit</button>
              <button className="btn small danger" onClick={() => act.run(async () => { await del('/me/addresses/' + a.id); await reload(); })}>Remove</button>
            </span>
          </div>
        ))}
        {form && (
          <div className="card pad stack" style={{ background: '#faf9f5' }}>
            <h3>{form.id ? 'Edit address' : 'New address'}</h3>
            <div className="grid g2" style={{ gap: 12 }}>
              <Field label="Label"><input value={form.label} onChange={set('label')} placeholder="Home, Work…" /></Field>
              <Field label="Country"><select value={form.country} onChange={set('country')}>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Field>
              <Field label="Street address"><input autoComplete="street-address" value={form.line1} onChange={set('line1')} /></Field>
              <Field label="City"><input autoComplete="address-level2" value={form.city} onChange={set('city')} /></Field>
              <Field label="ZIP / pincode"><input autoComplete="postal-code" value={form.postcode} onChange={set('postcode')} /></Field>
            </div>
            <label className="check"><input type="checkbox" checked={!!form.isDefault} onChange={(e) => setForm({ ...form, isDefault: e.target.checked })} />Use as my default address</label>
            <ErrorBox error={act.error} />
            <div className="row"><button className="btn primary" disabled={act.busy} onClick={save}>Save address</button><button className="btn" onClick={() => setForm(null)}>Cancel</button></div>
          </div>
        )}
        {!form && <ErrorBox error={act.error} />}
      </section>
      {toast}
    </>
  );
}

// ---------------------------------------------------------------- notifications
function Notifications() {
  const { data, error, reload } = useApi('/me/preferences');
  const act = useAction();
  const [toast, showToast] = useToast();
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const set = (k, v) => act.run(async () => { await api('/me/preferences', { method: 'PUT', body: { [k]: v } }); showToast('Saved'); await reload(); });
  return (
    <section className="card pad stack" style={{ maxWidth: 620 }}>
      <h2>How we reach you</h2>
      <span className="muted small">Every update, such as “ready for pickup”, “shipped” and “cancelled”, always shows in your notifications here. Choose what else you want sent to you.</span>
      <label className="check"><input type="checkbox" checked={data.email} disabled={act.busy} onChange={(e) => set('email', e.target.checked)} /><span><strong>Email</strong><br /><span className="small muted">Order, stringing and return updates</span></span></label>
      <label className="check"><input type="checkbox" checked={data.sms} disabled={act.busy || !data.hasPhone} onChange={(e) => set('sms', e.target.checked)} /><span><strong>Text message</strong><br /><span className="small muted">{data.hasPhone ? 'Order, stringing and return updates to your mobile' : <>Add your mobile number in <Link to="/me/account">your profile</Link> first</>}</span></span></label>
      <div className="banner info small">Email and text delivery switches on once Armerd connects a messaging provider. Until then your choices are saved and updates appear here and in the bell.</div>
      <ErrorBox error={act.error} />
      {toast}
    </section>
  );
}

// ---------------------------------------------------------------- clubs & membership
const FAVORITE_LIMIT = 5;
function Clubs() {
  const { refresh } = useAuth();
  const { modules: mods = {} } = useMarketplace();
  const membersOn = !!mods.members;
  const { data, error, reload } = useApi('/me/memberships');
  const clubs = useApi('/store/clubs');
  const [form, setForm] = useState({ slug: '', memberNo: '', lastName: '' });
  const [addFavSlug, setAddFavSlug] = useState('');
  const act = useAction();
  const favAct = useAction();

  const link = () => act.run(async () => {
    await post(`/store/${form.slug}/join`, { memberNo: form.memberNo, lastName: form.lastName });
    setForm({ slug: '', memberNo: '', lastName: '' });
    await Promise.all([reload(), refresh()]);
  });
  const favoriteCount = data?.memberships.filter((m) => m.isFavorite).length ?? 0;
  const toggleFavorite = (slug, on) => favAct.run(async () => {
    if (on) await post(`/me/favorite-clubs/${slug}`); else await del(`/me/favorite-clubs/${slug}`);
    await reload();
  });
  const addFavorite = () => favAct.run(async () => { await post(`/me/favorite-clubs/${addFavSlug}`); setAddFavSlug(''); await reload(); });

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  return (
    <>
      {data.stringJobs.length > 0 && (
        <section className="card pad stack">
          <h2>Racquets being strung</h2>
          {data.stringJobs.map((j) => <div key={j.id} className="kv"><span>{j.racquet} · {j.stringName} at {j.tension} · {j.club.name}</span><Pill tone={j.status === 'READY' ? 'lime' : ''}>{titleCase(j.status)}</Pill></div>)}
        </section>
      )}
      <section className="card pad stack">
        <div className="spread">
          <div><h2>Clubs you play at</h2><span className="muted small">Up to {FAVORITE_LIMIT} clubs. We default the pickup-club picker to these instead of your location.</span></div>
          <span className="small muted">{favoriteCount}/{FAVORITE_LIMIT}</span>
        </div>
        <ErrorBox error={favAct.error} />
        {favoriteCount === 0 && <span className="small muted">None yet. Pickup will default to clubs near you.</span>}
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {data.memberships.filter((m) => m.isFavorite).map((m) => (
            <span key={m.id} className="pill lime" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 6px 6px 12px' }}>
              {m.club.name}
              <button type="button" className="linkbtn" style={{ color: 'inherit' }} disabled={favAct.busy} onClick={() => toggleFavorite(m.club.slug, false)} aria-label={'Remove ' + m.club.name}>✕</button>
            </span>
          ))}
        </div>
        {favoriteCount < FAVORITE_LIMIT && (
          <div className="row">
            <select style={{ maxWidth: 260 }} value={addFavSlug} onChange={(e) => setAddFavSlug(e.target.value)}>
              <option value="">Add a club…</option>
              {(clubs.data || []).filter((c) => !data.memberships.some((m) => m.club.slug === c.slug && m.isFavorite)).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
            <button className="btn small" disabled={favAct.busy || !addFavSlug} onClick={addFavorite}>Add</button>
          </div>
        )}
      </section>
      <div className="grid g2">
        {data.memberships.map((m) => (setCurrency(m.club.currency),
          <section key={m.id} className="card pad stack">
            <div className="spread"><h2>{m.club.name}</h2>{membersOn && (m.isMember ? <Pill tone="lime">Member {m.memberNo}</Pill> : <Pill>Guest</Pill>)}</div>
            {!membersOn && m.storeCreditCents > 0 && <div className="kv"><span>Store credit</span><span>{money(m.storeCreditCents)}</span></div>}
            {membersOn && m.isMember && (
              <>
                <div className="kv"><span>Balance on account</span><strong>{money(m.balanceCents)}</strong></div>
                <div className="kv"><span>Available to charge</span><span>{money(Math.max(0, m.limitCents - m.balanceCents))}</span></div>
                {m.storeCreditCents > 0 && <div className="kv"><span>Store credit</span><span>{money(m.storeCreditCents)}</span></div>}
                <h3>Recent charges</h3>
                {m.entries.length === 0 && <span className="muted small">Nothing yet.</span>}
                {m.entries.map((e) => <div key={e.id} className="kv small"><span>{e.description}</span><span className="muted">{money(e.amountCents)} · {when(e.createdAt)}</span></div>)}
                {m.statements.length > 0 && <><h3>Statements</h3>{m.statements.map((s) => <div key={s.id} className="kv small"><span>{new Date(s.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span><span className="row">{money(s.totalCents)} <StatusPill status={s.status} /></span></div>)}</>}
              </>
            )}
            <div className="row">
              <Link to={'/store/' + m.club.slug} className="btn" style={{ alignSelf: 'flex-start' }}>Shop {m.club.name}</Link>
              <button type="button" className="btn small" disabled={favAct.busy || (!m.isFavorite && favoriteCount >= FAVORITE_LIMIT)} onClick={() => toggleFavorite(m.club.slug, !m.isFavorite)}>
                {m.isFavorite ? '★ Frequent club' : '☆ Mark as frequent'}
              </button>
            </div>
          </section>
        ))}
      </div>
      {membersOn && (
        <section className="card pad stack" style={{ maxWidth: 640 }}>
          <h2>Link a club membership</h2>
          <span className="muted small">Use the member number from your club card. Linking lets you charge purchases to your account.</span>
          <div className="grid g3" style={{ gap: 10 }}>
            <Field label="Club"><select value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })}><option value="">Choose</option>{(clubs.data || []).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></Field>
            <Field label="Member number"><input value={form.memberNo} onChange={(e) => setForm({ ...form, memberNo: e.target.value })} /></Field>
            <Field label="Last name"><input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} /></Field>
          </div>
          <ErrorBox error={act.error} />
          <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={act.busy || !form.slug || !form.memberNo || !form.lastName} onClick={link}>Link membership</button>
        </section>
      )}
    </>
  );
}
