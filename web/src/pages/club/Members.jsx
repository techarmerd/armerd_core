import { useState } from 'react';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useApi, Loading, ErrorBox, Empty, Pill, Kpi, useAction, useToast, Modal, Field, StatusPill, parseCSV } from '../../components/ui.jsx';
import { money, toCents, when, currencySymbol } from '../../format.js';

function MemberDetail({ id, onChanged }) {
  const { club } = useClub();
  const capi = useClubApi();
  const { data: m, reload } = useApi(`/clubs/${club.id}/members/${id}`);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('CARD');
  const act = useAction();
  const noteAct = useAction();
  const [notes, setNotes] = useState(null);
  const [tags, setTags] = useState('');
  // load the saved notes and tags into the editor once per member
  if (m && notes === null) { setNotes(m.notes || ''); setTags((m.tags || []).join(', ')); }
  if (!m) return <Loading />;
  const saveNotes = () => noteAct.run(async () => {
    await capi.patch(`/members/${id}/notes`, { notes: notes.trim() || null, tags: tags.split(',').map((x) => x.trim()).filter(Boolean) });
    await reload(); onChanged('Notes saved');
  });
  const pay = () => act.run(async () => {
    await capi.post(`/members/${id}/payments`, { amountCents: toCents(amount), method });
    setAmount(''); await reload(); onChanged('Payment recorded');
  });
  return (
    <div className="card pad stack">
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div className="stack" style={{ gap: 2 }}><span className="mono small muted">{m.memberNo}</span><h2 style={{ fontSize: 22 }}>{m.name}</h2><span className="small muted">{m.email || 'No email'} · {m.userId ? 'Linked to player app' : 'Not on the app yet'}</span></div>
        <div className="stack" style={{ gap: 2, alignItems: 'flex-end' }}><span className="small muted">Owes</span><strong style={{ fontSize: 24, fontFamily: 'var(--display)' }}>{money(m.balanceCents)}</strong><span className="small muted">Limit {money(m.limitCents)}{m.storeCreditCents ? ' · credit ' + money(m.storeCreditCents) : ''}</span></div>
      </div>
      {m.balanceCents > 0 && (
        <div className="row">
          <input className="input" style={{ width: 120 }} aria-label="Amount received" placeholder={`Amount ${currencySymbol(club.currency)}`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <select className="input" style={{ width: 'auto' }} aria-label="Paid by" value={method} onChange={(e) => setMethod(e.target.value)}><option value="CARD">Card</option><option value="CASH">Cash</option><option value="TRANSFER">Bank transfer</option></select>
          <button className="btn primary" disabled={!amount || act.busy} onClick={pay}>Record payment</button>
          <button className="linkbtn small" onClick={() => setAmount((m.balanceCents / 100).toFixed(2))}>Full balance</button>
        </div>
      )}
      <ErrorBox error={act.error} />
      <div className="card pad stack" style={{ background: '#faf9f5', gap: 8 }}>
        <h3>Notes and tags</h3>
        <textarea className="input" rows={3} aria-label="Notes about this member" placeholder="Prefers 52 lbs, plays Tuesdays, coaching juniors…" value={notes ?? ''} onChange={(e) => setNotes(e.target.value)} />
        <input className="input" aria-label="Tags" placeholder="Tags, separated by commas: coach, junior, league" value={tags} onChange={(e) => setTags(e.target.value)} />
        <ErrorBox error={noteAct.error} />
        <button className="btn small" style={{ alignSelf: 'flex-start' }} disabled={noteAct.busy} onClick={saveNotes}>Save notes</button>
      </div>
      <h3>Account activity</h3>
      {m.entries.length === 0 && <span className="muted small">No charges yet.</span>}
      {m.entries.map((e) => <div key={e.id} className="kv small"><span className="stack" style={{ gap: 2 }}><span>{e.description}</span><span className="muted">{when(e.createdAt)}{e.statementId ? ' · on statement' : ''}</span></span><span className="mono">{money(e.amountCents)}</span></div>)}
      {m.statements.length > 0 && <><h3>Statements</h3>{m.statements.map((s) => <div key={s.id} className="kv small"><span>{new Date(s.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span><span className="row">{money(s.totalCents)} <StatusPill status={s.status} /></span></div>)}</>}
    </div>
  );
}

export default function Members() {
  const { club } = useClub();
  const capi = useClubApi();
  const [q, setQ] = useState('');
  const [selId, setSelId] = useState(null);
  const [tag, setTag] = useState('');
  const [msgOpen, setMsgOpen] = useState(false);
  const [msg, setMsg] = useState({ subject: '', body: '', tag: '' });
  const [sent, setSent] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const defaultLimit = club.currency === 'INR' ? '10000' : '300';
  const [form, setForm] = useState({ memberNo: '', name: '', email: '', limit: defaultLimit });
  const [importRows, setImportRows] = useState(null);
  const { data, error, reload } = useApi(`/clubs/${club.id}/members?q=${encodeURIComponent(q)}`);
  const act = useAction();
  const [toast, showToast] = useToast();

  const add = () => act.run(async () => {
    await capi.post('/members', { memberNo: form.memberNo, name: form.name, email: form.email, limitCents: toCents(form.limit) });
    setAddOpen(false); setForm({ memberNo: '', name: '', email: '', limit: defaultLimit }); showToast('Member added'); reload();
  });
  const runStatements = () => act.run(async () => {
    if (!window.confirm('Create statements for every member with a balance?')) return;
    const r = await capi.post('/statements/run');
    showToast(`${r.created} statements created`); reload();
  });
  const readFile = async (f) => {
    const { headers, rows } = parseCSV(await f.text());
    const idx = (names) => headers.findIndex((h) => names.includes(h.toLowerCase()));
    const iNo = idx(['memberno', 'member no', 'member number', 'number', 'id']), iName = idx(['name', 'full name']), iEmail = idx(['email', 'e-mail']);
    setImportRows(rows.map((r) => ({ memberNo: (r[iNo] || '').trim(), name: (r[iName] || '').trim(), email: iEmail >= 0 ? (r[iEmail] || '').trim() : '' })).filter((r) => r.memberNo && r.name.length >= 2));
  };
  const doImport = () => act.run(async () => {
    const r = await capi.post('/members/import', { rows: importRows });
    setImportOpen(false); setImportRows(null); showToast(`${r.imported} members imported${r.skipped ? `, ${r.skipped} already existed` : ''}`); reload();
  });

  return (
    <>
      <div className="page-head">
        <div><div className="sub">Members can charge purchases to their account and pay monthly</div><h1>Members &amp; billing</h1></div>
        <div className="row">{club.role === 'OWNER' && <button className="btn" onClick={() => setImportOpen(true)}>Import members</button>}<button className="btn" onClick={() => setAddOpen(true)}>Add member</button>{club.role === 'OWNER' && <button className="btn primary" disabled={act.busy} onClick={runStatements}>Run statements</button>}</div>
      </div>
      <ErrorBox error={error || act.error} />
      {data && (
        <div className="grid g3">
          <Kpi label="Owed on member accounts" value={money(data.owedCents)} note={`${data.members.filter((m) => m.balanceCents > 0).length} members with a balance`} />
          <Kpi label="Members" value={data.count} note={`${data.members.filter((m) => m.user).length} linked to the player app`} />
          <Kpi label="Over their limit" value={data.members.filter((m) => m.balanceCents > m.limitCents).length} note="Charges to account are blocked" />
        </div>
      )}
      <div className="filters-row">
        <input className="input" style={{ width: 320 }} type="search" aria-label="Search members" placeholder="Search name, number or email" value={q} onChange={(e) => setQ(e.target.value)} />
        {data && [...new Set(data.members.flatMap((m) => m.tags || []))].length > 0 && (
          <div className="chips"><button className={'chip ' + (tag === '' ? 'on' : '')} onClick={() => setTag('')}>All</button>{[...new Set(data.members.flatMap((m) => m.tags || []))].sort().map((t) => <button key={t} className={'chip ' + (tag === t ? 'on' : '')} onClick={() => setTag(t)}>{t}</button>)}</div>
        )}
        {club.role === 'OWNER' && <button className="btn small" style={{ marginLeft: 'auto' }} onClick={() => { setSent(null); setMsg({ subject: '', body: '', tag }); setMsgOpen(true); }}>Message members</button>}
      </div>
      {!data ? <Loading /> : (
        <div className="split">
          <div className="card table-wrap">
            {data.members.length === 0 && <Empty>No members yet. Import your member list to enable charge-to-account.</Empty>}
            {data.members.length > 0 && (
              <table className="t">
                <thead><tr><th>Member</th><th>Number</th><th className="num">Owes</th><th className="num">Limit</th><th>App</th></tr></thead>
                <tbody>{data.members.filter((m) => !tag || (m.tags || []).includes(tag)).map((m) => (
                  <tr key={m.id} className={'clickable ' + (selId === m.id ? 'selected' : '')} onClick={() => setSelId(m.id)}>
                    <td><button className="linkbtn" style={{ color: 'var(--ink)', textDecoration: 'none', fontWeight: 500 }} onClick={() => setSelId(m.id)}>{m.name}</button>{(m.tags || []).length > 0 && <div className="row" style={{ gap: 4, marginTop: 2 }}>{m.tags.map((t) => <span key={t} className="pill" style={{ fontSize: 11 }}>{t}</span>)}</div>}</td>
                    <td className="mono">{m.memberNo}</td>
                    <td className="num">{m.balanceCents > m.limitCents ? <Pill tone="warn">{money(m.balanceCents)}</Pill> : money(m.balanceCents)}</td>
                    <td className="num muted">{money(m.limitCents)}</td>
                    <td>{m.user ? <Pill tone="blue">Linked</Pill> : <span className="muted small">—</span>}</td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </div>
          {selId ? <MemberDetail key={selId} id={selId} onChanged={(msg) => { showToast(msg); reload(); }} /> : <div className="card pad muted">Pick a member to see their account.</div>}
        </div>
      )}
      <Modal open={msgOpen} onClose={() => setMsgOpen(false)} title="Message your members">
        <div className="stack" style={{ gap: 12, minWidth: 'min(480px, 82vw)' }}>
          {sent != null ? <div className="banner info">Sent to {sent} member{sent === 1 ? '' : 's'} in the Armerd app.</div> : (
            <>
              <span className="muted small">Goes to members who are linked to the Armerd app, as a notification. Members who haven’t linked their account can’t receive it.</span>
              <Field label="To"><select value={msg.tag} onChange={(e) => setMsg({ ...msg, tag: e.target.value })}><option value="">All members</option>{[...new Set((data?.members || []).flatMap((m) => m.tags || []))].sort().map((t) => <option key={t} value={t}>Tagged “{t}”</option>)}</select></Field>
              <Field label="Subject"><input value={msg.subject} maxLength={80} onChange={(e) => setMsg({ ...msg, subject: e.target.value })} /></Field>
              <Field label="Message"><textarea rows={4} maxLength={500} value={msg.body} onChange={(e) => setMsg({ ...msg, body: e.target.value })} /></Field>
              <ErrorBox error={act.error} />
              <div className="row" style={{ justifyContent: 'flex-end' }}><button className="btn" onClick={() => setMsgOpen(false)}>Cancel</button><button className="btn primary" disabled={act.busy || msg.subject.trim().length < 3 || msg.body.trim().length < 3} onClick={() => act.run(async () => { const r = await capi.post('/members/message', { subject: msg.subject, body: msg.body, ...(msg.tag && { tag: msg.tag }) }); setSent(r.sent); })}>Send</button></div>
            </>
          )}
        </div>
      </Modal>
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add member">
        <Field label="Member number"><input value={form.memberNo} onChange={(e) => setForm({ ...form, memberNo: e.target.value })} /></Field>
        <Field label="Full name"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
        <Field label="Email"><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
        <Field label={`Account limit (${currencySymbol(club.currency)})`}><input inputMode="decimal" value={form.limit} onChange={(e) => setForm({ ...form, limit: e.target.value })} /></Field>
        <button className="btn primary" disabled={act.busy || !form.memberNo || form.name.length < 2} onClick={add}>Add member</button>
      </Modal>
      <Modal open={importOpen} onClose={() => { setImportOpen(false); setImportRows(null); }} title="Import members">
        <p className="muted">CSV with columns for member number, name and (optionally) email. Existing member numbers are skipped.</p>
        <input type="file" accept=".csv,text/csv" aria-label="Members CSV" onChange={(e) => e.target.files[0] && readFile(e.target.files[0])} />
        {importRows && <span>{importRows.length} members found{importRows[0] ? `, e.g. ${importRows[0].memberNo} ${importRows[0].name}` : ''}</span>}
        <button className="btn primary" disabled={!importRows?.length || act.busy} onClick={doImport}>Import</button>
      </Modal>
      {toast}
    </>
  );
}
