import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { downloadPdf } from '../../api.js';
import { useClub } from '../../components/Layouts.jsx';
import { useClubApi } from '../../clubApi.js';
import { useApi, Loading, ErrorBox, Empty, StatusPill, useAction, useToast, Modal, Field } from '../../components/ui.jsx';
import { money, when, optText } from '../../format.js';

const STAGES = ['', 'DRAFT', 'SENT', 'CONFIRMED', 'SHIPPED', 'RECEIVED', 'CANCELLED'];
const STAGE_LABEL = { '': 'All', DRAFT: 'Draft', SENT: 'Sent', CONFIRMED: 'Confirmed', SHIPPED: 'Shipped', RECEIVED: 'Received', CANCELLED: 'Cancelled' };
const FLOW = ['DRAFT', 'SENT', 'CONFIRMED', 'SHIPPED', 'RECEIVED'];

const EMPTY_VENDOR = { name: '', contactName: '', gstNo: '', address: '', email: '', phone: '' };

function poSteps(po) {
  if (po.status === 'CANCELLED') return [{ label: 'Cancelled', state: 'done' }];
  const idx = FLOW.indexOf(po.status);
  const labels = { DRAFT: 'Draft', SENT: 'Sent to vendor', CONFIRMED: 'Vendor confirmed', SHIPPED: 'Vendor shipped', RECEIVED: 'Received at club' };
  return FLOW.map((s, i) => ({ label: labels[s], state: i < idx ? 'done' : i === idx ? 'now' : '' }));
}

function VendorFormFields({ value, onChange }) {
  const set = (k) => (e) => onChange({ ...value, [k]: k === 'gstNo' ? e.target.value.toUpperCase() : e.target.value });
  return (
    <div className="grid g2" style={{ gap: 10 }}>
      <Field label="Vendor name"><input value={value.name} onChange={set('name')} placeholder="e.g. Yonex Sunrise India" /></Field>
      <Field label="Contact person name"><input value={value.contactName} onChange={set('contactName')} placeholder="e.g. Rohan Kapoor" /></Field>
      <Field label="GST No."><input className="mono" value={value.gstNo} onChange={set('gstNo')} maxLength={30} placeholder="e.g. 29AABCS1429B1Z5" /></Field>
      <Field label="Phone"><input value={value.phone} onChange={set('phone')} placeholder="+91 98..." /></Field>
      <Field label="Email"><input type="email" value={value.email} onChange={set('email')} placeholder="orders@vendor.com" /></Field>
      <div style={{ gridColumn: '1 / -1' }}>
        <Field label="Address">
          <textarea rows={2} value={value.address} onChange={set('address')} placeholder="Street, industrial area, city, pincode" />
        </Field>
      </div>
    </div>
  );
}

function VendorSummary({ vendor }) {
  if (!vendor) return null;
  const parts = [
    vendor.contactName && `Contact: ${vendor.contactName}`,
    vendor.gstNo && `GST No.: ${vendor.gstNo}`,
    vendor.email,
    vendor.phone
  ].filter(Boolean);
  return (
    <div className="stack" style={{ gap: 2 }}>
      {parts.length > 0 && <span className="small muted">{parts.join(' · ')}</span>}
      {vendor.address && <span className="small muted">Address: {vendor.address}</span>}
    </div>
  );
}

function EditVendorModal({ vendor, open, onClose, onSaved }) {
  const capi = useClubApi();
  const act = useAction();
  const [f, setF] = useState(EMPTY_VENDOR);

  useEffect(() => {
    if (open && vendor) {
      setF({
        name: vendor.name || '',
        contactName: vendor.contactName || '',
        gstNo: vendor.gstNo || '',
        address: vendor.address || '',
        email: vendor.email || '',
        phone: vendor.phone || ''
      });
      act.setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, vendor]);

  const submit = () => act.run(async () => {
    const saved = await capi.patch(`/vendors/${vendor.id}`, f);
    onSaved(saved);
  });

  return (
    <Modal open={open} onClose={onClose} title="Edit vendor details">
      <div className="stack" style={{ gap: 12 }}>
        <VendorFormFields value={f} onChange={setF} />
        <ErrorBox error={act.error} />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={act.busy || f.name.trim().length < 2} onClick={submit}>
            {act.busy ? 'Saving…' : 'Save vendor'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function PODetail({ po, currency, onSend, onCancel, onReceive, onDownloadPdf, onVendorSaved, busy }) {
  const [receiveOpen, setReceiveOpen] = useState(false);
  const [editVendor, setEditVendor] = useState(false);
  const vendorLink = typeof window !== 'undefined' ? `${window.location.origin}/vendor/${po.accessToken}` : '';
  const canCancel = ['DRAFT', 'SENT', 'CONFIRMED'].includes(po.status);
  const canReceive = ['SENT', 'CONFIRMED', 'SHIPPED'].includes(po.status);
  const remaining = po.lines.reduce((s, l) => s + (l.qtyOrdered - l.qtyReceived), 0);

  return (
    <div className="card pad stack">
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div className="stack" style={{ gap: 4 }}>
          <span className="mono small muted">{po.number} · {when(po.createdAt)}</span>
          <h2 style={{ fontSize: 22 }}>{po.vendor.name}</h2>
          <VendorSummary vendor={po.vendor} />
          <button type="button" className="linkbtn small" style={{ alignSelf: 'flex-start' }} onClick={() => setEditVendor(true)}>
            Edit vendor details
          </button>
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
          <span className="small" style={{ fontWeight: 600 }}>Vendor link (share this to confirm or mark shipped)</span>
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
        <button type="button" className="btn" disabled={busy} onClick={() => onDownloadPdf(po)}>Download PO PDF</button>
        {po.status === 'DRAFT' && <button className="btn accent" disabled={busy} onClick={onSend}>Send to vendor</button>}
        {canReceive && remaining > 0 && <button className="btn accent" disabled={busy} onClick={() => setReceiveOpen(true)}>Receive delivery</button>}
        {canCancel && <button className="btn danger" disabled={busy} onClick={onCancel}>Cancel order</button>}
      </div>
      <ReceiveModal po={po} open={receiveOpen} onClose={() => setReceiveOpen(false)} onReceive={onReceive} busy={busy} />
      <EditVendorModal
        vendor={po.vendor}
        open={editVendor}
        onClose={() => setEditVendor(false)}
        onSaved={() => { setEditVendor(false); onVendorSaved(); }}
      />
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
  const products = useApi(open ? `/clubs/${club.id}/products` : null);
  const [vendorId, setVendorId] = useState('');
  const [newVendor, setNewVendor] = useState(null);
  const [note, setNote] = useState('');
  const [scope, setScope] = useState('low');
  const [lines, setLines] = useState({}); // variantId -> { on, qty, cost, name, sku, isLow }
  const [createdPo, setCreatedPo] = useState(null);
  const act = useAction();

  useEffect(() => {
    if (open) {
      setCreatedPo(null);
      setVendorId('');
      setNewVendor(null);
      setNote('');
      act.setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!products.data) return;
    const next = {};
    let lowCount = 0;
    for (const p of products.data) {
      for (const v of p.variants) {
        if (v.isService) continue;
        const isLow = v.stock <= v.reorderPoint;
        if (isLow) lowCount++;
        const suggested = Math.max(1, (v.reorderPoint || 2) * 2 - v.stock);
        next[v.id] = {
          on: false,
          qty: suggested,
          cost: v.costCents ? v.costCents / 100 : (v.priceCents ? Math.round(v.priceCents * 0.6) / 100 : 0),
          name: (p.brand ? p.brand + ' ' : '') + p.name + (optText(v.options) ? ' · ' + optText(v.options) : ''),
          sku: v.sku,
          stock: v.stock,
          isLow
        };
      }
    }
    setLines(next);
    setScope(lowCount > 0 ? 'low' : 'all');
  }, [products.data]);

  if (!open) return null;
  const set = (id, patch) => setLines((s) => ({ ...s, [id]: { ...s[id], ...patch } }));
  const allEntries = Object.entries(lines);
  const lowEntries = allEntries.filter(([, l]) => l.isLow);
  const shownEntries = scope === 'low' ? lowEntries : allEntries;
  const selected = allEntries.filter(([, l]) => l.on);
  const total = selected.reduce((s, [, l]) => s + l.qty * l.cost * 100, 0);
  const pickedVendor = (vendors.data || []).find((v) => v.id === vendorId);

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
    setCreatedPo(po);
    onCreated(po);
  });

  if (createdPo) {
    return (
      <Modal open={open} onClose={onClose} title={`Draft ${createdPo.number} created`}>
        <div className="stack" style={{ gap: 12 }}>
          <div className="banner info">
            Draft <strong>{createdPo.number}</strong> for <strong>{createdPo.vendor.name}</strong> ({createdPo.lines.length} item{createdPo.lines.length === 1 ? '' : 's'} · {money(createdPo.totalCostCents, club.currency)}) is ready.
          </div>
          <VendorSummary vendor={createdPo.vendor} />
          <ErrorBox error={act.error} />
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn primary"
              disabled={act.busy}
              onClick={() => act.run(() => downloadPdf(`/clubs/${club.id}/purchase-orders/${createdPo.id}/pdf`, `${createdPo.number}.pdf`))}
            >
              {act.busy ? 'Preparing PDF…' : 'Download PO PDF'}
            </button>
            <button type="button" className="btn" onClick={onClose}>Done</button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal open={open} onClose={onClose} title="Create PO (purchase order)">
      <div className="stack" style={{ gap: 12 }}>
        <Field label="Vendor">
          <select value={newVendor ? '__new' : vendorId} onChange={(e) => { if (e.target.value === '__new') setNewVendor({ ...EMPTY_VENDOR }); else { setNewVendor(null); setVendorId(e.target.value); } }}>
            <option value="">Choose a vendor</option>
            {(vendors.data || []).map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            <option value="__new">+ Add a new vendor</option>
          </select>
        </Field>
        {!newVendor && pickedVendor && (
          <div className="card pad" style={{ background: '#faf9f5', padding: '10px 12px' }}>
            <VendorSummary vendor={pickedVendor} />
          </div>
        )}
        {newVendor && <VendorFormFields value={newVendor} onChange={setNewVendor} />}
        <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}>
          <h3>Items to order</h3>
          <div className="chips">
            <button type="button" className={'chip ' + (scope === 'low' ? 'on' : '')} onClick={() => setScope('low')}>Low stock ({lowEntries.length})</button>
            <button type="button" className={'chip ' + (scope === 'all' ? 'on' : '')} onClick={() => setScope('all')}>All items ({allEntries.length})</button>
          </div>
        </div>
        {!products.data ? <Loading /> : shownEntries.length === 0 ? (
          <Empty>{scope === 'low' ? 'Nothing is below its reorder point right now. Switch to All items above to reorder any product.' : 'No products in your catalog yet.'}</Empty>
        ) : (
          <div className="stack" style={{ gap: 8, maxHeight: 300, overflowY: 'auto' }}>
            {shownEntries.map(([id, l]) => (
              <div key={id} className="row" style={{ gap: 10, alignItems: 'center' }}>
                <input type="checkbox" checked={l.on} onChange={(e) => set(id, { on: e.target.checked })} />
                <div className="stack" style={{ gap: 0, flex: 1, minWidth: 0 }}>
                  <span className="small" style={{ fontWeight: 500 }}>{l.name}</span>
                  <span className="mono small muted">{l.sku} · {l.stock} in stock</span>
                </div>
                <input type="number" min={1} value={l.qty} disabled={!l.on} onChange={(e) => set(id, { qty: e.target.value })} style={{ width: 64, minHeight: 34 }} className="input" aria-label="Quantity" />
                <span className="small muted">×</span>
                <input type="number" min={0} step="0.01" value={l.cost} disabled={!l.on} onChange={(e) => set(id, { cost: e.target.value })} style={{ width: 82, minHeight: 34 }} className="input" aria-label="Unit cost" />
              </div>
            ))}
          </div>
        )}
        <Field label="Note (optional)"><input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Rush this if you can" /></Field>
        <ErrorBox error={act.error} />
        <div className="spread">
          <span className="small muted">{selected.length} item{selected.length === 1 ? '' : 's'} · {money(total, club.currency)}</span>
          <button className="btn accent" disabled={act.busy} onClick={submit}>{act.busy ? 'Creating…' : 'Create PO (draft)'}</button>
        </div>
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
  const downloadPoPdf = (po) => act.run(async () => {
    await downloadPdf(`/clubs/${club.id}/purchase-orders/${po.id}/pdf`, `${po.number}.pdf`);
  });

  return (
    <>
      <div className="page-head">
        <div><div className="sub">Reorder low stock from your vendors, then check deliveries in</div><h1>Purchasing</h1></div>
        <button className="btn primary" onClick={() => setNewOpen(true)}>Create PO (purchase order)</button>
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
          {sel ? (
            <PODetail
              po={sel}
              currency={club.currency}
              busy={act.busy}
              onSend={send}
              onCancel={cancel}
              onReceive={receive}
              onDownloadPdf={downloadPoPdf}
              onVendorSaved={() => { showToast('Vendor details updated'); reload(); }}
            />
          ) : <div />}
        </div>
      )}
      <NewPOModal
        open={newOpen}
        onClose={() => { setNewOpen(false); if (params.get('new')) { params.delete('new'); setParams(params, { replace: true }); } }}
        onCreated={(po) => { setStage(''); setSelId(po.id); showToast('Draft created'); reload(); }}
      />
      {toast}
    </>
  );
}
