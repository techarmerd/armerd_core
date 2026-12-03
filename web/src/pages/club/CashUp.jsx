import { useState } from 'react';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useApi, Loading, ErrorBox, Kpi, Pill, useAction, useToast } from '../../components/ui.jsx';
import { money, toCents } from '../../format.js';

// End of day: count the till, compare it with what the system expects, and close it. Cash in store sales,
// less cash refunded, plus the opening float.
export default function CashUp() {
  const { club } = useClub();
  const capi = useClubApi();
  const { data: d, error, reload } = useApi(`/clubs/${club.id}/cash-up`);
  const [counted, setCounted] = useState('');
  const [float, setFloat] = useState('');
  const [note, setNote] = useState('');
  const act = useAction();
  const [toast, showToast] = useToast();
  if (error) return <ErrorBox error={error} />;
  if (!d) return <Loading />;
  const m = (v) => money(v, d.currency);
  const expected = (float ? toCents(float) : 0) + d.expectedCashCents;
  const variance = counted === '' ? null : toCents(counted) - expected;
  const close = () => act.run(async () => {
    await capi.post('/cash-up', { countedCashCents: toCents(counted), floatCents: float ? toCents(float) : 0, note: note.trim() || undefined });
    showToast('Till closed for the day'); await reload();
  });
  const tone = (v) => (v === 0 ? 'lime' : 'warn');
  return (
    <>
      <div className="page-head"><div><div className="sub">Count the till at close and compare it with what the system expects. {d.day}</div><h1>Cash-up</h1></div></div>
      <div className="grid g4">
        <Kpi label="Cash sales today" value={m(d.cashSales)} note={`${d.orders} in-store sales`} />
        <Kpi label="Cash refunded" value={m(d.cashRefunds)} note="Handed back from the till" />
        <Kpi label="Card takings" value={m(d.cardCents)} note="Net of card refunds" />
        <Kpi label="Charged to accounts" value={m(d.accountSales)} note="Not cash or card" />
      </div>
      {d.closed ? (
        <section className="card pad stack" style={{ maxWidth: 560 }}>
          <div className="spread"><h2>Till closed</h2><Pill tone={tone(d.closed.varianceCents)}>{d.closed.varianceCents === 0 ? 'Balanced' : (d.closed.varianceCents > 0 ? 'Over by ' : 'Short by ') + m(Math.abs(d.closed.varianceCents))}</Pill></div>
          <div className="kv"><span>Expected in the till</span><strong>{m(d.closed.expectedCashCents)}</strong></div>
          <div className="kv"><span>Counted</span><strong>{m(d.closed.countedCashCents)}</strong></div>
          {d.closed.note && <span className="muted small">“{d.closed.note}”</span>}
          <span className="muted small">Today’s till is closed. New cash sales will count towards tomorrow.</span>
        </section>
      ) : (
        <section className="card pad stack" style={{ maxWidth: 560 }}>
          <h2>Close the till</h2>
          <label className="field">Opening float (cash you started the day with)<input className="input" inputMode="decimal" value={float} onChange={(e) => setFloat(e.target.value)} placeholder="0.00" /></label>
          <div className="kv"><span>Expected cash in the till</span><strong>{m(expected)}</strong></div>
          <label className="field">Cash counted<input className="input" inputMode="decimal" value={counted} onChange={(e) => setCounted(e.target.value)} placeholder="0.00" /></label>
          {variance != null && <div className={'banner' + (variance === 0 ? ' info' : '')}>{variance === 0 ? 'The till balances.' : (variance > 0 ? 'Over by ' : 'Short by ') + m(Math.abs(variance)) + '. Add a note if you know why.'}</div>}
          <label className="field">Note (optional)<input className="input" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} /></label>
          <ErrorBox error={act.error} />
          <button className="btn primary" style={{ alignSelf: 'flex-start' }} disabled={act.busy || counted === ''} onClick={close}>Close the till</button>
        </section>
      )}
      <section className="card">
        <div className="card-head"><h2>Previous days</h2></div>
        {d.history.length === 0 && <div className="empty">Closed days appear here.</div>}
        {d.history.map((h) => (
          <div key={h.id} className="listrow" style={{ cursor: 'default' }}>
            <span className="stack" style={{ gap: 2 }}><strong>{h.day}</strong><span className="muted small">Expected {m(h.expectedCashCents)} · counted {m(h.countedCashCents)}{h.note ? ' · ' + h.note : ''}</span></span>
            <Pill tone={tone(h.varianceCents)}>{h.varianceCents === 0 ? 'Balanced' : (h.varianceCents > 0 ? '+' : '−') + m(Math.abs(h.varianceCents))}</Pill>
          </div>
        ))}
      </section>
      {toast}
    </>
  );
}
