import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { post } from '../api.js';
import { useCart } from '../cart.jsx';
import { Modal, ErrorBox, Field, useAction, useToast } from './ui.jsx';
import { money } from '../format.js';

const REASONS = ['Ordered by mistake', 'Need to change the order', 'Found it somewhere else', 'Taking too long', 'Other'];

// Cancelling an order as the player. `order.cancel` (from the API) says whether it is allowed and why not.
export function CancelOrderModal({ order, open, onClose, onCancelled }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [other, setOther] = useState('');
  const act = useAction();
  if (!order) return <Modal open={false} onClose={onClose} title="" />;
  const text = reason === 'Other' ? other.trim() : reason;
  const paid = order.paymentStatus === 'PAID';
  const go = () => act.run(async () => {
    const fresh = await post(`/me/orders/${order.id}/cancel`, { reason: text });
    onCancelled?.(fresh);
  });
  return (
    <Modal open={open} onClose={onClose} title={`Cancel order ${order.number}?`}>
      <div className="stack" style={{ gap: 12, minWidth: 'min(480px, 82vw)' }}>
        <span className="muted small">
          {order.lines.map((l) => `${l.qty} × ${l.name}`).join(', ')} · {money(order.totalCents, order.club.currency)} at {order.club.name}.
          {' '}{paid ? 'You’ll be refunded in full, to the way you paid.' : 'Nothing has been charged.'}
        </span>
        <div className="stack" style={{ gap: 6 }}>
          <span className="small">Why are you cancelling?</span>
          <div className="chips">{REASONS.map((r) => <button type="button" key={r} className={'chip ' + (reason === r ? 'on' : '')} aria-pressed={reason === r} onClick={() => setReason(r)}>{r}</button>)}</div>
        </div>
        {reason === 'Other' && <Field label="Tell the club"><input value={other} maxLength={200} onChange={(e) => setOther(e.target.value)} /></Field>}
        <ErrorBox error={act.error} />
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button className="btn" onClick={onClose}>Keep my order</button>
          <button className="btn danger" disabled={act.busy || text.length < 2} onClick={go}>{act.busy ? 'Cancelling…' : 'Cancel order'}</button>
        </div>
      </div>
    </Modal>
  );
}

// "Order again": puts the same items back in the cart at today's price, for whatever is still in stock.
export function useReorder() {
  const { add } = useCart();
  const nav = useNavigate();
  const act = useAction();
  const [toast, showToast] = useToast();
  const reorder = (orderId) => act.run(async () => {
    const r = await post(`/me/orders/${orderId}/reorder`, {});
    for (const l of r.lines) add(l.clubSlug, l.clubName, { variantId: l.variantId, qty: l.qty, maxStock: l.inStock, name: l.name, brand: l.brand, options: l.options, priceCents: l.priceCents });
    if (!r.lines.length) { showToast('Nothing from that order is available right now'); return; }
    if (r.unavailable.length) showToast(`Added to your cart. Not available: ${r.unavailable.map((u) => u.name).join(', ')}`);
    nav('/cart');
  });
  return { reorder, busy: act.busy, error: act.error, toast };
}
