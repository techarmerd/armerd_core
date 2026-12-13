import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { post } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { SPORTS } from '../../format.js';
import { Field, ErrorBox, useAction, useApi } from '../../components/ui.jsx';
import { AuthSide } from './Login.jsx';
import { COUNTRIES } from '../../location.jsx';

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export default function StartClub() {
  const nav = useNavigate();
  const { refresh } = useAuth();
  const { data: mkts } = useApi('/clubs/markets');
  const countryOptions = mkts?.length ? mkts.map((m) => [m.code, m.name]) : COUNTRIES;
  const [form, setForm] = useState({ name: '', slug: '', city: '', country: 'IN', postcode: '', sports: [] });
  const [slugTouched, setSlugTouched] = useState(false);
  const { busy, error, run } = useAction();

  const toggle = (s) => setForm((f) => ({ ...f, sports: f.sports.includes(s) ? f.sports.filter((x) => x !== s) : [...f.sports, s] }));
  const ready = form.name.trim().length >= 2 && form.slug.length >= 3 && form.postcode.trim().length >= 3 && form.sports.length > 0;
  const submit = (e) => {
    e.preventDefault();
    run(async () => {
      const club = await post('/clubs', form);
      await refresh();
      nav('/club/' + club.id + '/setup', { replace: true });
    });
  };

  return (
    <div className="auth">
      <AuthSide />
      <form className="auth-form" onSubmit={submit}>
        <span className="muted small">Step 1 of 6</span>
        <h1>Tell us about your club</h1>
        <ErrorBox error={error} />
        <Field label="Club name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value, slug: slugTouched ? form.slug : slugify(e.target.value) })} /></Field>
        <Field label="Store link" hint={'armerd.com/store/' + (form.slug || 'your-club')}>
          <input required className="mono" value={form.slug} onChange={(e) => { setSlugTouched(true); setForm({ ...form, slug: slugify(e.target.value) }); }} />
        </Field>
        <div className="grid g2" style={{ gap: 12 }}>
          <Field label="Country"><select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>{countryOptions.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></Field>
          <Field label={form.country === 'IN' ? 'Pincode' : 'Postcode'} hint="Puts your club on the map for players nearby"><input required value={form.postcode} onChange={(e) => setForm({ ...form, postcode: e.target.value })} /></Field>
        </div>
        <Field label="City"><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
        <div className="field">Sports you sell for {form.sports.length === 0 && <span className="small muted">(pick at least one)</span>}
          <div className="chips">{SPORTS.map((s) => <button type="button" key={s} className={'chip ' + (form.sports.includes(s) ? 'on' : '')} aria-pressed={form.sports.includes(s)} onClick={() => toggle(s)}>{s}</button>)}</div>
        </div>
        <button className="btn accent big" disabled={busy || !ready}>{busy ? 'Creating…' : 'Create club'}</button>
      </form>
    </div>
  );
}
