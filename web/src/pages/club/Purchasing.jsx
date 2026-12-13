import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useApi, Loading, ErrorBox, Empty, StatusPill, Pill, useAction, useToast, Modal, Field } from '../../components/ui.jsx';
import { money, when, optText } from '../../format.js';

const STAGES = ['', 'DRAFT', 'SENT', 'CONFIRMED', 'SHIPPED', 'RECEIVED', 'CANCELLED'];
const STAGE_LABEL = { '': 'All', DRAFT: 'Draft', SENT: 'Sent', CONFIRMED: 'Confirmed', SHIPPED: 'Shipped', RECEIVED: 'Received', CANCELLED: 'Cancelled' };
const FLOW = ['DRAFT', 'SENT', 'CONFIRMED', 'SHIPPED', 'RECEIVED'];

function poSteps(po) {
  if (po.status === 'CANCELLED') return [{ label: 'Cancelled', state: 'done' }];
  const idx = FLOW.indexOf(po.status);
  const labels = { DRAFT: 'Draft', SENT: 'Sent to vendor', CONFIRMED: 'Vendor confirmed', SHIPPED: 'Vendor shipped', RECEIVED: 'Received at club' };
  return FLOW.map((s, i) => ({ label: labels[s], state: i < idx ? 'done' : i === idx ? 'now' : '' }));
}

function PODetail({ po, currency, onSend, onCancel, onReceive, busy }) {
  const [receiveOpen, setReceiveOpen] = useState(false);
  const vendorLink = typeof window !== 'undefined' ? `${window.location.origin}/vendor/${po.accessToken}` : '';
  const canCancel = ['DRAFT', 'SENT', 'CONFIRMED'].includes(po.status);
  const canReceive = ['SENT', 'CONFIRMED', 'SHIPPED'].includes(po.status);
  const remaining = po.lines.reduce((s, l) => s + (l.qtyOrdered - l.qtyReceived), 0);

  return (
    <div className="card pad stack">
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div className="stack" style={{ gap: 2 }}>
          <span className="mono small muted">{po.number} · {when(po.createdAt)}</span>
          <h2 style={{ fontSize: 22 }}>{po.vendor.name}</h2>
          <span className="small muted">{[po.vendor.email, po.vendor.phone].filter(Boolean).join(' · ')}</span>
        </div>
        <StatusPill status={po.status} />
      </div>
      {po.note && <span className="small muted">Note: {po.note}</span>}
      <div>
        {po.lines.map((l) => (
          <div className="kv" key={l.id}>
            <span className="stack" style={{ gap: 2 }}>
              <span>{l.qtyOrdered} × {l.name}</span>
              <span className="mono small muted">{l.variant?.sku}{l.qtyReceived > 0 ? ` · ${l.qtyReceived} received` : ''}</span>
            </span>
            <span>{money(l.qtyOrdered * l.costCents, currency)}</span>
          </div>
        ))}
        <div className="kv"><strong>Total cost</strong><strong>{money(po.totalCostCents, currency)}</strong></div>
      </div>
      {po.status !== 'DRAFT' && po.status !== 'CANCELLED' && (
        <div className="card pad stack" style={{ background: '#faf9f5', gap: 6 }}>
          <span className="small" style={{ fontWeight: 600 }}>Vendor link (email is mocked — share this to test the vendor side)</span>
          <div className="row"><input className="input mono small" readOnly value={vendorLink} onFocus={(e) => e.target.select()} /></div>
        </div>
      )}
      <div className="card pad" style={{ background: '#faf9f5' }}>
        <h3 style={{ marginBottom: 10 }}>Progress</h3>
        <div className="timeline">
          {poSteps(po).map((s, i) => <div className="tl" key={i}><span className={'dot ' + s.state} /><span>{s.label}</span></div>)}
        </div>
        <h3 style={{ margin: '6px 0 8px' }}>History</h3>
        {po.events.map((e) => <div key={e.id} className="kv small"><span>{e.message}</span><span className="muted">{e.actorName || e.actorKind} · {when(e.createdAt)}</span></div>)}
      </div>
      <div className="row">
        {po.status === 'DRAFT' && <button className="btn accent" disabled={busy} onClick={onSend}>Send to vendor</button>}
        {canReceive && remaining > 0 && <button className="btn accent" disabled={busy} onClick={() => setReceiveOpen(true)}>Receive delivery</button>}
        {canCancel && <button className="btn danger" disabled={busy} onClick={onCancel}>Cancel order</button>}
      </div>
      <ReceiveModal po={po} open={receiveOpen} onClose={() => setReceiveOpen(false)} onReceive={onReceive} busy={busy} />
    </div>
  );
}

function ReceiveModal({ po, open, onClose, onReceive, busy }) {
  const [qty, setQty] = useState({});
  useEffect(() => {
    if (open) setQty(Object.fromEntries(po.lines.map((l) => [l.id, l.qtyOrdered - l.qtyReceived])));
  }, [open, po]);
  const submit = async () => {
    const lines = Object.entries(qty).filter(([, q]) => q > 0).map(([lineId, q]) => ({ lineId, qty: Number(q) }));
    if (!lines.length) return;
    await onReceive(lines);
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title={'Receive ' + po.number}>
      <p className="muted small">Enter what actually arrived. This creates a delivery on the shelf for each line.</p>
      {po.lines.map((l) => {
        const remaining = l.qtyOrdered - l.qtyReceived;
        if (remaining <= 0) return null;
        return (
          <Field key={l.id} label={`${l.name} · ${remaining} still due`}>
            <input type="number" min={0} max={remaining} value={qty[l.id] ?? 0} onChange={(e) => setQty({ ...qty, [l.id]: e.target.value })} />
          </Field>
        );
      })}
      <button className="btn accent" disabled={busy} onClick={submit}>Confirm delivery</button>
    </Modal>
  );
}

function NewPOModal({ open, onClose, onCreated }) {
  const { club } = useClub();
  const capi = useClubApi();
  const vendors = useApi(open ? `/clubs/${club.id}/vendors` : null);
  const low = useApi(open ? `/clubs/${club.id}/products?low=1` : null);
  const [vendorId, setVendorId] = useState('');
  const [newVendor, setNewVendor] = useState(null);
  const [note, setNote] = useState('');
  const [lines, setLines] = useState({}); // variantId -> { on, qty, cost, name, sku }
  const act = useAction();

  useEffect(() => {
    if (!low.data) return;
    const next = {};
    for (const p of low.data) {
      for (const v of p.variants) {
        if (v.isService || v.stock > v.reorderPoint) continue;
        const suggested = Math.max(1, v.reorderPoint * 2 - v.stock);
        next[v.id] = { on: false, qty: suggested, cost: v.costCents ? v.costCents / 100 : 0, name: (p.brand ? p.brand + ' ' : '') + p.name + (optText(v.options) ? ' · ' + optText(v.options) : ''), sku: v.sku };
      }
    }
    setLines(next);
  }, [low.data]);

  if (!open) return null;
  const set = (id, patch) => setLines((s) => ({ ...s, [id]: { ...s[id], ...patch } }));
  const selected = Object.entries(lines).filter(([, l]) => l.on);
  const total = selected.reduce((s, [, l]) => s + l.qty * l.cost * 100, 0);

  const submit = () => act.run(async () => {
    let vId = vendorId;
    if (newVendor) {
      const v = await capi.post('/vendors', newVendor);
      vId = v.id;
    }
    if (!vId) throw new Error('Choose or add a vendor');
    if (!selected.length) throw new Error('Select at least one item to reorder');
    const po = await capi.post('/purchase-orders', {
      vendorId: vId, note: note || undefined,
      lines: selected.map(([variantId, l]) => ({ variantId, qty: Number(l.qty), costCents: Math.round(l.cost * 100) }))
    });
    onCreated(po);
  });

  return (
    <Modal open={open} onClose={onClose} title="New purchase order">
      <Field label="Vendor">
        <select value={newVendor ? '__new' : vendorId} onChange={(e) => { if (e.target.value === '__new') setNewVendor({ name: '', email: '', phone: '' }); else { setNewVendor(null); setVendorId(e.target.value); } }}>
          <option value="">Choose a vendor</option>
          {(vendors.data || []).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          <option value="__new">+ Add a new vendor</option>
        </select>
      </Field>
      {newVendor && (
        <div className="grid g3" style={{ gap: 10 }}>
          <Field label="Vendor name"><input value={newVendor.name} onChange={(e) => setNewVendor({ ...newVendor, name: e.target.value })} /></Field>
          <Field label="Email"><input type="email" value={newVendor.email} onChange={(e) => setNewVendor({ ...newVendor, email: e.target.value })} /></Field>
          <Field label="Phone"><input value={newVendor.phone} onChange={(e) => setNewVendor({ ...newVendor, phone: e.target.value })} /></Field>
        </div>
      )}
      <h3>Low and out-of-stock items</h3>
      {!low.data ? <Loading /> : Object.keys(lines).length === 0 ? <Empty>Nothing is below its reorder point right now.</Empty> : (
        <div className="stack" style={{ gap: 8, maxHeight: 320, overflowY: 'auto' }}>
          {Object.entries(lines).map(([id, l]) => (
            <div key={id} className="row" style={{ gap: 10, alignItems: 'center' }}>
              <input type="checkbox" checked={l.on} onChange={(e) => set(id, { on: e.target.checked })} />
              <div className="stack" style={{ gap: 0, flex: 1, minWidth: 0 }}>
                <span className="small" style={{ fontWeight: 500 }}>{l.name}</span>
                <span className="mono small muted">{l.sku}</span>
              </div>
              <input type="number" min={1} value={l.qty} disabled={!l.on} onChange={(e) => set(id, { qty: e.target.value })} style={{ width: 64, minHeight: 34 }} className="input" aria-label="Quantity" />
              <span className="small muted">×</span>
              <input type="number" min={0} step="0.01" value={l.cost} disabled={!l.on} onChange={(e) => set(id, { cost: e.target.value })} style={{ width: 76, minHeight: 34 }} className="input" aria-label="Unit cost" />
            </div>
          ))}
        </div>
      )}
      <Field label="Note (optional)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Rush this if you can" /></Field>
      <ErrorBox error={act.error} />
      <div className="spread">
        <span className="small muted">{selected.length} item{selected.length === 1 ? '' : 's'} · {money(total, club.currency)}</span>
        <button className="btn accent" disabled={act.busy} onClick={submit}>{act.busy ? 'Creating…' : 'Create draft'}</button>
      </div>
    </Modal>
  );
}

export default function Purchasing() {
  const { club } = useClub();
  const capi = useClubApi();
  const [params, setParams] = useSearchParams();
  const [stage, setStage] = useState('');
  const [selId, setSelId] = useState(null);
  const [newOpen, setNewOpen] = useState(params.get('new') === '1');
  const { data, error, reload } = useApi(`/clubs/${club.id}/purchase-orders${stage ? '?status=' + stage : ''}`);
  const act = useAction();
  const [toast, showToast] = useToast();

  const rows = data || [];
  const sel = rows.find((p) => p.id === selId) || rows[0];

  const send = () => act.run(async () => { await capi.post(`/purchase-orders/${sel.id}/send`); showToast('Sent to vendor'); await reload(); });
  const cancel = () => act.run(async () => { await capi.post(`/purchase-orders/${sel.id}/cancel`); showToast('Order cancelled'); await reload(); });
  const receive = (lines) => act.run(async () => { await capi.post(`/purchase-orders/${sel.id}/receive`, { lines }); showToast('Stock updated'); await reload(); });

  return (
    <>
      <div className="page-head">
        <div><div className="sub">Reorder low stock from your vendors, then check deliveries in</div><h1>Purchasing</h1></div>
        <button className="btn primary" onClick={() => setNewOpen(true)}>New purchase order</button>
      </div>
      <div className="chips">
        {STAGES.map((s) => <button key={s || 'all'} className={'chip ' + (stage === s ? 'on' : '')} onClick={() => { setStage(s); setSelId(null); }}>{STAGE_LABEL[s]}</button>)}
      </div>
      <ErrorBox error={error || act.error} />
      {!data ? <Loading /> : (
        <div className="split">
          <div className="card">
            {rows.length === 0 && <Empty>No purchase orders yet.</Empty>}
            {rows.map((po) => (
              <button key={po.id} className={'listrow ' + (sel?.id === po.id ? 'on' : '')} onClick={() => setSelId(po.id)}>
                <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                  <strong><span className="mono">{po.number}</span> · {po.vendor.name}</strong>
                  <span className="muted small">{po.lines.length} item{po.lines.length === 1 ? '' : 's'} · {money(po.totalCostCents, club.currency)}</span>
                </span>
                <span className="stack" style={{ gap: 4, alignItems: 'flex-end' }}>
                  <StatusPill status={po.status} />
                  <span className="muted small">{when(po.createdAt)}</span>
                </span>
              </button>
            ))}
          </div>
          {sel ? <PODetail po={sel} currency={club.currency} busy={act.busy} onSend={send} onCancel={cancel} onReceive={receive} /> : <div />}
        </div>
      )}
      <NewPOModal
        open={newOpen}
        onClose={() => { setNewOpen(false); if (params.get('new')) { params.delete('new'); setParams(params, { replace: true }); } }}
        onCreated={(po) => { setNewOpen(false); setStage(''); setSelId(po.id); showToast('Draft created'); reload(); if (params.get('new')) { params.delete('new'); setParams(params, { replace: true }); } }}
      />
      {toast}
    </>
  );
}
