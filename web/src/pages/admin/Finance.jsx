import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, downloadCsv } from '../../api.js';
import { useCan } from '../../auth.jsx';
import { useApi, Loading, ErrorBox, Empty, Pill, Modal, Field, Kpi, useAction } from '../../components/ui.jsx';
import { money, inrWhole, when, toCents, isoWeek, lastWeek, periodLabel } from '../../format.js';
import { Tabs, useAdminAction } from './adminKit.jsx';
import DeliveryFinance from './DeliveryFinance.jsx';

const PO_TONE = { PAID: 'lime', HELD: 'warn', PENDING: '' };

export default function Finance() {
  const [tab, setTab] = useState('summary');
  const disputes = useApi('/admin/finance/disputes?status=OPEN');
  return (
    <>
      <div className="page-head"><div><div className="sub">What clubs earn, what Armerd keeps, payouts and disputes. Payouts run weekly, Monday to Sunday. Only online card orders are paid through Armerd.</div><h1>Finance</h1></div></div>
      <Tabs value={tab} onChange={setTab} tabs={[['summary', 'Period summary'], ['payouts', 'Club payouts'], ['delivery', 'Delivery & riders'], ['disputes', 'Disputes', disputes.data?.length]]} />
      {tab === 'summary' && <Summary />}
      {tab === 'payouts' && <Payouts />}
      {tab === 'delivery' && <DeliveryFinance />}
      {tab === 'disputes' && <Disputes onChanged={disputes.reload} />}
    </>
  );
}

function Summary() {
  const can = useCan();
  const [period, setPeriod] = useState(lastWeek());
  const { data, error, reload } = useApi('/admin/finance/summary?period=' + period);
  const { act, toast, run } = useAdminAction(reload);
  const exp = useAction();
  const gen = (clubId, club) => run(clubId ? `Generate payout for ${club}` : `Generate payouts for ${period}`, '/admin/finance/payouts/generate', { period, ...(clubId && { clubId }) });
  return (
    <>
      <div className="filters-row" style={{ justifyContent: 'space-between' }}>
        <label className="small muted">Week (Mon–Sun) <input type="week" value={period} max={lastWeek()} onChange={(e) => e.target.value && setPeriod(e.target.value)} /></label>
        <div className="row">
          <button className="btn" disabled={exp.busy} onClick={() => exp.run(() => downloadCsv('/admin/finance/summary?format=csv&period=' + period, `armerd-finance-${period}.csv`))}>Export CSV</button>
          {can('finance') && <button className="btn primary" disabled={act.busy || !data?.totals.pending} onClick={() => gen()}>Generate payouts ({data?.totals.pending ?? 0})</button>}
        </div>
      </div>
      <ErrorBox error={error || act.error || exp.error} />
      {!data ? <Loading /> : (
        <>
          <div className="grid g4">
            <Kpi label="Online card sales" value={inrWhole(data.totals.grossInrCents)} note={`${data.totals.orders} orders · INR equivalent`} />
            <Kpi label="Armerd fees" value={inrWhole(data.totals.feeInrCents)} note="By pickup and delivery slab" />
            <Kpi label="Owed to clubs" value={inrWhole(data.totals.netInrCents)} note="After refunds and fees" />
            <Kpi label="Payouts to generate" value={data.totals.pending} note="Clubs with sales and no payout yet" />
          </div>
          <section className="card table-wrap">
            {data.rows.length === 0 && <Empty>No online card sales in {period}.</Empty>}
            {data.rows.length > 0 && (
              <table className="t">
                <thead><tr><th>Club</th><th className="num">Orders</th><th className="num">Sales</th><th className="num">Refunds</th><th className="num">Fee</th><th className="num">Net to club</th><th>Payout</th></tr></thead>
                <tbody>{data.rows.map((r) => (
                  <tr key={r.clubId}>
                    <td><Link to={'/admin/clubs/' + r.clubId} style={{ color: 'var(--ink)', textDecoration: 'none', fontWeight: 500 }}>{r.club}</Link><div className="muted small">{r.city} · {r.currency}</div></td>
                    <td className="num">{r.orders}</td>
                    <td className="num">{money(r.grossCents, r.currency)}</td>
                    <td className="num">{r.refundCents ? money(-r.refundCents, r.currency) : '—'}</td>
                    <td className="num">{money(r.feeCents, r.currency)}<div className="muted small">{(r.feeBps / 100).toFixed(1)}%{r.feeOverride ? ' · custom' : ''}</div></td>
                    <td className="num"><strong>{money(r.netCents, r.currency)}</strong></td>
                    <td>{r.payout ? <Pill tone={PO_TONE[r.payout.status]}>{r.payout.status.charAt(0) + r.payout.status.slice(1).toLowerCase()}</Pill> : can('finance') ? <button className="btn small" disabled={act.busy} onClick={() => gen(r.clubId, r.club)}>Generate</button> : <span className="muted small">Not generated</span>}{r.payoutsHeld && <> <Pill tone="warn">Club on hold</Pill></>}</td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </section>
        </>
      )}
      {toast}
    </>
  );
}

function Payouts() {
  const can = useCan();
  const [status, setStatus] = useState('');
  const { data, error, reload } = useApi('/admin/finance/payouts' + (status ? '?status=' + status : ''));
  const { act, toast, run } = useAdminAction(reload);
  const exp = useAction();
  return (
    <>
      <div className="filters-row" style={{ justifyContent: 'space-between' }}>
        <div className="chips">{[['', 'All'], ['PENDING', 'Pending'], ['HELD', 'Held'], ['PAID', 'Paid']].map(([k, l]) => <button key={k || 'all'} className={'chip ' + (status === k ? 'on' : '')} onClick={() => setStatus(k)}>{l}</button>)}</div>
        <button className="btn" disabled={exp.busy} onClick={() => exp.run(() => downloadCsv('/admin/finance/payouts?format=csv', 'armerd-payouts.csv'))}>Export CSV</button>
      </div>
      <ErrorBox error={error || act.error || exp.error} />
      {!data ? <Loading /> : data.length === 0 ? <Empty>No payouts.</Empty> : (
        <section className="card table-wrap">
          <table className="t">
            <thead><tr><th>Club</th><th>Period</th><th className="num">Sales</th><th className="num">Refunds</th><th className="num">Fee</th><th className="num">Net</th><th>Status</th><th /></tr></thead>
            <tbody>{data.map((p) => (
              <tr key={p.id}>
                <td><Link to={'/admin/clubs/' + p.clubId} style={{ color: 'var(--ink)', textDecoration: 'none', fontWeight: 500 }}>{p.club.name}</Link></td>
                <td className="small">{periodLabel(p.periodStart, p.periodEnd)}</td>
                <td className="num">{money(p.grossCents, p.currency)}</td>
                <td className="num">{p.refundCents ? money(-p.refundCents, p.currency) : '—'}</td>
                <td className="num">{money(p.feeCents, p.currency)}</td>
                <td className="num"><strong>{money(p.netCents, p.currency)}</strong></td>
                <td><Pill tone={PO_TONE[p.status]}>{p.status.charAt(0) + p.status.slice(1).toLowerCase()}</Pill>{p.paidAt && <div className="muted small">{when(p.paidAt)}</div>}</td>
                <td>{can('finance') && p.status !== 'PAID' && <span className="row" style={{ gap: 6, flexWrap: 'nowrap', justifyContent: 'flex-end' }}><button className="btn small" disabled={act.busy} onClick={() => run((p.status === 'HELD' ? 'Release payout for ' : 'Hold payout for ') + p.club.name, `/admin/finance/payouts/${p.id}/hold`, {})}>{p.status === 'HELD' ? 'Release' : 'Hold'}</button>{p.status === 'PENDING' && <button className="btn primary small" disabled={act.busy} onClick={() => run('Mark paid: ' + p.club.name, `/admin/finance/payouts/${p.id}/pay`, {})}>Mark paid</button>}</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </section>
      )}
      {toast}
    </>
  );
}

function Disputes({ onChanged }) {
  const can = useCan();
  const [status, setStatus] = useState('OPEN');
  const { data, error, reload } = useApi('/admin/finance/disputes' + (status ? '?status=' + status : ''));
  const clubs = useApi('/admin/clubs');
  const [open, setOpen] = useState(false);
  const act = useAction();
  const done = () => { reload(); onChanged?.(); };
  const resolve = (d, s) => act.run(async () => {
    const note = window.prompt(`Note for marking this dispute ${s.toLowerCase()} (optional)`);
    if (note === null) return;
    await api(`/admin/finance/disputes/${d.id}/resolve`, { method: 'POST', body: { status: s, note: note || undefined } });
    done();
  });
  return (
    <>
      <div className="filters-row" style={{ justifyContent: 'space-between' }}>
        <div className="chips">{[['OPEN', 'Open'], ['WON', 'Won'], ['LOST', 'Lost'], ['', 'All']].map(([k, l]) => <button key={k || 'all'} className={'chip ' + (status === k ? 'on' : '')} onClick={() => setStatus(k)}>{l}</button>)}</div>
        {can('finance') && <button className="btn primary" onClick={() => setOpen(true)}>Record a dispute</button>}
      </div>
      <ErrorBox error={error || act.error} />
      {!data ? <Loading /> : data.length === 0 ? <Empty>No {status.toLowerCase()} disputes.</Empty> : (
        <section className="card">
          {data.map((d) => (
            <div key={d.id} className="listrow" style={{ cursor: 'default' }}>
              <span className="stack" style={{ gap: 2 }}><strong>{d.club.name} · {money(d.amountCents, d.club.currency)}</strong><span className="muted small">{d.reason} · opened {when(d.createdAt)}{d.note ? ' · ' + d.note : ''}</span></span>
              {d.status === 'OPEN' && can('finance') ? <span className="row" style={{ gap: 6 }}><button className="btn small" disabled={act.busy} onClick={() => resolve(d, 'LOST')}>Mark lost</button><button className="btn primary small" disabled={act.busy} onClick={() => resolve(d, 'WON')}>Mark won</button></span> : <Pill tone={d.status === 'WON' ? 'lime' : d.status === 'LOST' ? 'warn' : ''}>{d.status.charAt(0) + d.status.slice(1).toLowerCase()}</Pill>}
            </div>
          ))}
        </section>
      )}
      <DisputeModal open={open} clubs={clubs.data || []} onClose={() => setOpen(false)} onDone={() => { setOpen(false); done(); }} />
    </>
  );
}

function DisputeModal({ open, clubs, onClose, onDone }) {
  const [f, setF] = useState({ clubId: '', amount: '', reason: '' });
  const act = useAction();
  const club = clubs.find((c) => c.id === f.clubId);
  return (
    <Modal open={open} onClose={onClose} title="Record a payment dispute">
      <div className="stack" style={{ gap: 12, minWidth: 'min(480px, 82vw)' }}>
        <Field label="Club"><select value={f.clubId} onChange={(e) => setF({ ...f, clubId: e.target.value })}><option value="">Choose a club</option>{clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label={`Amount${club ? ' (' + club.currency + ')' : ''}`}><input inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Reason given by the card issuer"><input value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
        <ErrorBox error={act.error} />
        <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={onClose}>Cancel</button><button className="btn primary" disabled={act.busy || !f.clubId || !f.amount || f.reason.length < 3} onClick={() => act.run(async () => { await api('/admin/finance/disputes', { method: 'POST', body: { clubId: f.clubId, amountCents: toCents(f.amount), reason: f.reason } }); setF({ clubId: '', amount: '', reason: '' }); onDone(); })}>Record dispute</button></div>
      </div>
    </Modal>
  );
}
