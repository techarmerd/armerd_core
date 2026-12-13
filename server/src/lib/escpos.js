// Turns the receipt / packing-slip data (lib/receipts.js) into raw ESC/POS bytes for a thermal printer. The server does
// the layout so the tablet app only has to send the bytes over Bluetooth or USB, and so the layout is the same everywhere
// and testable. Printers read plain ASCII safely, so every text is reduced to ASCII (Rs. / INR for currency, "x" for ×).
const ESC = 0x1b, GS = 0x1d, LF = 0x0a;

// Characters per line at the printers' standard font: 58 mm paper = 32, 80 mm paper = 48.
export const WIDTHS = { 58: 32, 80: 48 };

const ascii = (s) => String(s ?? '')
  .replace(/₹/g, 'Rs.').replace(/£/g, 'GBP ').replace(/€/g, 'EUR ')
  .replace(/[×✕]/g, 'x').replace(/[–—−]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/·/g, '|').replace(/…/g, '...')
  .replace(/ /g, ' ')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^\x20-\x7e]/g, '?');

const wrap = (text, width) => {
  const out = [];
  for (const para of String(text ?? '').split('\n').map(ascii)) {
    let line = '';
    for (const word of para.split(' ')) {
      if (word.length > width) { // a very long word (an SKU, a long email) is cut rather than lost
        if (line) { out.push(line); line = ''; }
        for (let i = 0; i < word.length; i += width) out.push(word.slice(i, i + width));
        continue;
      }
      if (!line) line = word; else if ((line + ' ' + word).length <= width) line += ' ' + word; else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
};

class Receipt {
  constructor(width) { this.width = width; this.bytes = [ESC, 0x40]; this.preview = []; }
  raw(...b) { this.bytes.push(...b); return this; }
  put(text) { for (const ch of ascii(text)) this.bytes.push(ch.charCodeAt(0)); return this; }
  line(text = '', { align = 'left', bold = false, big = false } = {}) {
    const w = big ? Math.floor(this.width / 2) : this.width; // double-width characters take two columns
    for (const l of wrap(text, w)) {
      this.raw(ESC, 0x61, { left: 0, center: 1, right: 2 }[align]).raw(ESC, 0x45, bold ? 1 : 0).raw(GS, 0x21, big ? 0x11 : 0x00).put(l).raw(LF);
      this.preview.push(align === 'center' ? l.padStart(Math.floor((w + l.length) / 2)).slice(0, w) : align === 'right' ? l.padStart(w) : l);
    }
    this.raw(ESC, 0x45, 0).raw(GS, 0x21, 0).raw(ESC, 0x61, 0);
    return this;
  }
  rule(ch = '-') { return this.line(ch.repeat(this.width)); }
  // "label ........ amount": the label wraps if it must, the amount stays on the right of the first line.
  cols(left, right, opts = {}) {
    const r = ascii(right), room = this.width - r.length - 1;
    const parts = wrap(left, Math.max(room, 8));
    parts.forEach((p, i) => this.line(i === 0 ? p + ' '.repeat(Math.max(1, this.width - p.length - r.length)) + r : p, opts));
    return this;
  }
  feed(n = 1) { for (let i = 0; i < n; i++) { this.raw(LF); this.preview.push(''); } return this; }
  cut() { return this.raw(ESC, 0x64, 3).raw(GS, 0x56, 0x42, 0x00); } // feed a little, then a partial cut
  build() { return { bytes: Buffer.from(this.bytes), preview: this.preview.join('\n') }; }
}

const fmtMoney = (cents, currency) => ascii(new Intl.NumberFormat('en-IN', { style: 'currency', currency, currencyDisplay: 'code' }).format((cents || 0) / 100)).replace(/\s+/g, ' ');
const fmtWhen = (d, tz) => ascii(new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(d)));
const title = (s) => (s === 'UPI' ? 'UPI' : String(s || '').toLowerCase().replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase()));

function receiptDoc(r, d, m) {
  const { club, order: o, totals: t } = d;
  r.line(club.name, { align: 'center', bold: true, big: true });
  const addr = [club.addressLine, club.phone].filter(Boolean).join(' | ');
  if (addr) r.line(addr, { align: 'center' });
  r.rule().cols('Receipt', o.number).cols('Date', fmtWhen(o.createdAt, club.timezone));
  if (o.customerName && o.customerName !== 'Walk-in') r.cols('Customer', o.customerName);
  r.rule();
  for (const l of d.lines) r.cols(`${l.qty} x ${l.name}`, m(l.totalCents));
  r.rule().cols('Subtotal', m(t.subtotalCents));
  if (t.discountCents > 0) r.cols(`Discount${t.discountLabel ? ' (' + t.discountLabel + ')' : ''}`, '-' + m(t.discountCents));
  if (t.shipCents > 0) r.cols('Delivery', m(t.shipCents));
  r.cols('Tax', m(t.taxCents));
  if (t.storeCreditCents > 0) r.cols('Store credit', '-' + m(t.storeCreditCents));
  r.cols('TOTAL', m(t.totalCents), { bold: true }).rule();
  for (const p of t.payments) r.cols(`${t.paymentStatus === 'PAID' ? 'Paid by' : 'To pay by'} ${title(p.method)}`, m(p.cents));
  if (t.refundedCents > 0) r.cols('Refunded', '-' + m(t.refundedCents));
  r.rule().line(`Thank you for shopping at ${club.name}`, { align: 'center' });
  if (club.returnWindowDays > 0) r.line(`Returns within ${club.returnWindowDays} days with this receipt`, { align: 'center' });
}

function slipDoc(r, d, m) {
  const { club, order: o, delivery } = d;
  const items = d.lines.filter((l) => !l.isService);
  r.line('PACKING SLIP - DELIVERY', { align: 'center', bold: true });
  r.line(o.number, { align: 'center', bold: true, big: true });
  r.line(fmtWhen(o.createdAt, club.timezone), { align: 'center' }).rule();
  r.line('DELIVER TO', { bold: true }).line(o.customerName, { bold: true });
  if (o.customerPhone) r.line(o.customerPhone);
  const a = delivery.address;
  r.line(a ? [a.line1, [a.city, a.postcode].filter(Boolean).join(' ')].filter(Boolean).join('\n') : 'No address on this order');
  const count = items.reduce((s, l) => s + l.qty, 0);
  r.rule().line(`PACK (${count} item${count === 1 ? '' : 's'})${o.pickFrom ? ' from ' + o.pickFrom : ''}`, { bold: true });
  for (const l of items) { r.line(`[ ] ${l.qty} x ${l.name}`); if (l.sku) r.line('    ' + l.sku); }
  r.rule().cols('Order total', m(d.totals.totalCents)).cols('Payment', d.totals.paymentStatus === 'PAID' ? 'Paid online' : title(d.totals.paymentStatus)).rule();
  r.line('Hand this parcel only to the Armerd rider named in the app, after they show their 4-digit pickup PIN.');
  r.line(`From ${club.name}${club.phone ? ' | ' + club.phone : ''}`, { align: 'center' });
}

// doc: 'receipt' | 'slip'; paper: 58 | 80 (mm). Returns the bytes and a plain-text preview of the same layout.
export function renderEscpos(doc, data, paper = 80) {
  const width = WIDTHS[paper];
  if (!width) throw new Error('Paper must be 58 or 80');
  const r = new Receipt(width);
  const m = (c) => fmtMoney(c, data.club.currency);
  (doc === 'slip' ? slipDoc : receiptDoc)(r, data, m);
  r.feed(1).cut();
  const { bytes, preview } = r.build();
  return { bytes, preview, width };
}
