// Payment provider boundary. The mock provider approves everything so the app works end to end.
// To go live, implement the same three functions with Stripe:
//   charge  -> PaymentIntent on the club's connected account with application_fee_amount = feeCents
//   refund  -> stripe.refunds.create({ payment_intent, amount, reverse_transfer: true })
//   connect -> stripe.accounts.create({ type: 'express' }) + accountLinks.create(...)
import crypto from 'node:crypto';

const id = (p) => p + '_' + crypto.randomBytes(8).toString('hex');

export const payments = {
  async charge({ amountCents, club }) {
    if (amountCents < 0) throw new Error('Negative charge');
    return { ok: true, ref: id('pay_mock'), account: club.stripeAccountId };
  },
  async refund({ paymentRef, amountCents }) {
    return { ok: true, ref: id('re_mock'), paymentRef, amountCents };
  },
  async connect(club) {
    return { accountId: club.stripeAccountId || id('acct_mock') };
  }
};
