import { useState } from 'react';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useApi, Loading, ErrorBox, Empty, Pill, Modal, Field, useAction, useToast } from '../../components/ui.jsx';
import { money, toCents, when, SPORTS } from '../../format.js';

const BLANK = { label: '', kind: 'PERCENT', value: '', code: '', scope: 'ALL', scopeValue: '', minSpend: '', startsAt: '', endsAt: '', usageLimit: '', active: true };
const toDate = (s) => (s ? new Date(s + 'T00:00:00').toISOString() : null);
const toEnd = (s) => (s ? new Date(s + 'T23:59:59').toISOString() : null);
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');

// Sales and coupon codes. Without a code a promotion applies by itself at checkout; with a code the player types it.
export default function Promotions() {
  const { club } = useClub();
  const capi = useClubApi();
  const owner = club.role === 'OWNER';
  const { data, error, reload } = useApi(`/clubs/${club.id}/promotions`);
  const [form, setForm] = useState(null);
  const act = useAction();
  const [toast, showToast] = useToast();
  const m = (v) => money(v, club.currency);

  const describe = (p) => `${p.kind === 'PERCENT' ? p.value + '% off' : m(p.value) + ' off'} ${p.scope === 'ALL' ? 'everything' : p.scope === 'SPORT' ? p.scopeValue : p.scope === 'CATEGORY' ? p.scopeValue : p.scopeValue + ' products'}${p.minSubtotalCents ? ' · min spend ' + m(p.minSubtotalCents) : ''}`;
  const state = (p) => (!p.active ? ['Off', ''] : p.endsAt && new Date(p.endsAt) < new Date() ? ['Ended', ''] : p.startsAt && new Date(p.startsAt) > new Date() ? ['Scheduled', 'blue'] : p.usageLimit != null && p.used >= p.usageLimit ? ['Used up', ''] : ['Live', 'lime']);
  const edit = (p) => setForm({ id: p.id, label: p.label, kind: p.kind, value: p.kind === 'PERCENT' ? String(p.value) : (p.value / 100).toFixed(2), code: p.code || '', scope: p.scope, scopeValue: p.scopeValue || '', minSpend: p.minSubtotalCents ? (p.minSubtotalCents / 100).toFixed(2) : '', startsAt: day(p.startsAt), endsAt: day(p.endsAt), usageLimit: p.usageLimit ?? '', active: p.active });
  const save = () => act.run(async () => {
    const body = {
      label: form.label, kind: form.kind, value: form.kind === 'PERCENT' ? Number(form.value) : toCents(form.value), code: form.code.trim() || null,
      scope: form.scope, scopeValue: form.scope === 'ALL' ? null : form.scopeValue.trim(), minSubtotalCents: form.minSpend ? toCents(form.minSpend) : 0,
      startsAt: toDate(form.startsAt), endsAt: toEnd(form.endsAt), usageLimit: form.usageLimit === '' ? null : Number(form.usageLimit), active: form.active
    };
    if (form.id) await capi.patch('/promotions/' + form.id, body); else await capi.post('/promotions', body);
    setForm(null); showToast('Promotion saved'); await reload();
  });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <div className="page-head"><div><div className="sub">Sales that apply automatically, and coupon codes players type at checkout. One promotion per order: the one that takes the most off.</div><h1>Promotions</h1></div>
        {owner && <button className="btn primary" onClick={() => setForm({ ...BLANK })}>New promotion</button>}</div>
      <ErrorBox error={error || (!form && act.error)} />
      {!data ? <Loading /> : data.length === 0 ? <Empty>No promotions yet. {owner ? 'Create a sale or a coupon code to bring players in.' : 'The club admin can create them.'}</Empty> : (
        <section className="card">
          {data.map((p) => {
            const [label, tone] = state(p);
            return (
              <div key={p.id} className="listrow" style={{ cursor: 'default', alignItems: 'flex-start' }}>
                <span className="stack" style={{ gap: 3 }}>
                  <strong>{p.label} {p.code && <span className="mono small" style={{ background: 'var(--line-soft)', borderRadius: 6, padding: '2px 8px' }}>{p.code}</span>}</strong>
                  <span className="muted small">{describe(p)}</span>
                  <span className="muted small">{p.code ? 'Coupon code' : 'Automatic'}{p.startsAt ? ` · from ${when(p.startsAt)}` : ''}{p.endsAt ? ` · until ${when(p.endsAt)}` : ''} · used {p.used}{p.usageLimit != null ? ` of ${p.usageLimit}` : ''}</span>
                </span>
                <span className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                  <Pill tone={tone}>{label}</Pill>
                  {owner && <>
                    <button className="btn small" disabled={act.busy} onClick={() => act.run(async () => { await capi.patch('/promotions/' + p.id, { active: !p.active }); await reload(); })}>{p.active ? 'Turn off' : 'Turn on'}</button>
                    <button className="btn small" onClick={() => edit(p)}>Edit</button>
                    <button className="btn small danger" disabled={act.busy} onClick={() => act.run(async () => { if (!window.confirm(p.used ? 'This promotion has been used, so it will be turned off instead of deleted. Continue?' : 'Delete this promotion?')) return; await capi.del('/promotions/' + p.id); await reload(); })}>Delete</button>
                  </>}
                </span>
              </div>
            );
          })}
        </section>
      )}
      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? 'Edit promotion' : 'New promotion'}>
        {form && (
          <div className="stack" style={{ gap: 12, minWidth: 'min(560px, 84vw)' }}>
            <Field label="Name" hint="Players see this, e.g. “Weekend sale”"><input value={form.label} onChange={set('label')} /></Field>
            <div className="grid g2" style={{ gap: 12 }}>
              <Field label="Type"><select value={form.kind} onChange={set('kind')}><option value="PERCENT">Percentage off</option><option value="AMOUNT">Amount off ({club.currency})</option></select></Field>
              <Field label={form.kind === 'PERCENT' ? 'Percent (1–90)' : 'Amount off'}><input inputMode="decimal" value={form.value} onChange={set('value')} /></Field>
              <Field label="Applies to"><select value={form.scope} onChange={set('scope')}><option value="ALL">Everything</option><option value="SPORT">One sport</option><option value="CATEGORY">One category</option><option value="BRAND">One brand</option></select></Field>
              {form.scope === 'SPORT'
                ? <Field label="Sport"><select value={form.scopeValue} onChange={set('scopeValue')}><option value="">Choose</option>{SPORTS.map((s) => <option key={s}>{s}</option>)}</select></Field>
                : form.scope !== 'ALL' && <Field label={form.scope === 'BRAND' ? 'Brand' : 'Category'}><input value={form.scopeValue} onChange={set('scopeValue')} placeholder={form.scope === 'BRAND' ? 'Yonex' : 'Tennis racquet'} /></Field>}
              <Field label="Coupon code" hint="Leave empty to apply automatically"><input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="WELCOME10" /></Field>
              <Field label="Minimum spend (optional)"><input inputMode="decimal" value={form.minSpend} onChange={set('minSpend')} /></Field>
              <Field label="Starts (optional)"><input type="date" value={form.startsAt} onChange={set('startsAt')} /></Field>
              <Field label="Ends (optional)"><input type="date" value={form.endsAt} onChange={set('endsAt')} /></Field>
              <Field label="Use limit (optional)" hint="Total times it can be used"><input type="number" min="1" value={form.usageLimit} onChange={set('usageLimit')} /></Field>
            </div>
            <ErrorBox error={act.error} />
            <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn primary" disabled={act.busy || form.label.trim().length < 2 || !form.value} onClick={save}>Save promotion</button></div>
          </div>
        )}
      </Modal>
      {toast}
    </>
  );
}
