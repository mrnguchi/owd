import {reservePickup} from './pickup.mjs';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db, transaction } from './db.mjs';
import { visitStatus } from './appointments.mjs';
import { queueOrderMail } from './mail.mjs';

const base = 'https://api.paymegate.com/v1';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function paymentsEnabled() {
  return process.env.PAYMEGATE_ENABLED === 'true' && Boolean(process.env.PAYMEGATE_API_KEY && process.env.PAYMEGATE_WEBHOOK_SECRET)
    && process.env.SITE_URL?.startsWith('https://');
}

async function api(path, payload) {
  const response = await fetch(base + path, {
    method: payload ? 'POST' : 'GET',
    headers: { 'X-API-Key': process.env.PAYMEGATE_API_KEY, Accept: 'application/json', ...(payload && { 'Content-Type': 'application/json' }) },
    body: payload ? JSON.stringify(payload) : undefined, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('PayMeGate returned HTTP ' + response.status);
  return (await response.json()).data;
}

function checkoutLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.port
      && /(?:^|\.)paymegate\.(?:com|org)$/.test(url.hostname) ? url.href : null;
  } catch { return null; }
}

export async function initiatePayment(id, cartId) {
  if (!paymentsEnabled()) return null;
  const claim = transaction(connection => {
    const order = connection.prepare('SELECT * FROM orders WHERE id = ? AND cart_id = ?').get(id, cartId);
    const payment = connection.prepare('SELECT * FROM payments WHERE order_id = ?').get(id);
    const visit = connection.prepare('SELECT * FROM appointments WHERE order_id = ?').get(id);
    if (!order || order.status !== 'Pending review' || payment?.provider !== 'PAYMEGATE'
      || ['Paid', 'Cancelled'].includes(payment.status) || (visit && !['Awaiting payment','Expired','Cancelled'].includes(visitStatus(visit)))) return null;
    if (payment.checkout_url) return { url: payment.checkout_url };
    if (payment.status !== 'Pending') return null;
    connection.prepare("UPDATE payments SET status = 'Creating' WHERE order_id = ?").run(id);
    return { order, payment };
  });
  if (!claim || claim.url) return claim?.url ?? null;
  const { order, payment } = claim;
  try {
    const customer = JSON.parse(order.customer);
    const remote = await api('/orders', {
      externalId: id, amount: (payment.amount / 100).toFixed(2), currency: 'USD',
      paymentMethodsKeys: (process.env.PAYMEGATE_METHOD_KEYS || '*').split(',').map(value => value.trim()).filter(Boolean),
      customer: { email: customer.email, fullName: customer.name },
      backUrl: new URL('/order-confirmation/' + id, process.env.SITE_URL).href,
      description: JSON.parse(order.items).map(item => item.quantity + ' x ' + item.title).join(', ').slice(0, 500),
    });
    const url = checkoutLink(remote?.checkoutUrl);
    if (!uuid.test(remote?.orderUUID ?? '') || !url) throw new Error('Invalid PayMeGate order');
    db().prepare(`UPDATE payments SET remote_id = ?, checkout_url = ?, status = CASE WHEN status = 'Paid' THEN status ELSE 'Open' END
      WHERE order_id = ? AND (remote_id IS NULL OR remote_id = ?)`).run(remote.orderUUID, url, id, remote.orderUUID);
    return url;
  } catch {
    // An interrupted response may still have created a provider order.
    db().prepare("UPDATE payments SET status = 'Review' WHERE order_id = ? AND status = 'Creating'").run(id);
    return null;
  }
}

export function verifyEvent(headers, raw, now = Date.now()) {
  const secret = process.env.PAYMEGATE_WEBHOOK_SECRET;
  const timestamp = headers.get('x-paymegate-timestamp') ?? '';
  if (!secret || !/^\d{10}(?:\d{3})?$/.test(timestamp)) return null;
  const eventTime = Number(timestamp) * (timestamp.length === 10 ? 1000 : 1);
  if (Math.abs(now - eventTime) > 300_000) return null;
  const keys = [Buffer.from(secret)];
  if (/^[A-Za-z0-9_+/-]+={0,2}$/.test(secret) && secret.replace(/=+$/, '').length % 4 !== 1) keys.push(Buffer.from(secret, 'base64'));
  const candidates = (headers.get('x-paymegate-signature') ?? '').split(',').map(value => value.trim().replace(/^(?:v\d+|sha256)=/i, ''));
  const matches = keys.some(key => {
    const signature = createHmac('sha256', key).update(timestamp + '.').update(raw).digest();
    return ['hex', 'base64', 'base64url'].some(encoding => {
      const expected = Buffer.from(signature.toString(encoding));
      return candidates.some(candidate => {
        const supplied = Buffer.from(candidate);
        return supplied.length === expected.length && timingSafeEqual(expected, supplied);
      });
    });
  });
  if (!matches) return null;
  try {
    const body = JSON.parse(raw.toString('utf8'));
    return body?.type === 'order.paid' && headers.get('x-paymegate-event') === body.type
      && uuid.test(body.id ?? '') && body.id === headers.get('x-paymegate-event-id')
      && uuid.test(body.orderUUID ?? '') && /^[a-f0-9]{64}$/.test(body.externalId ?? '') ? body : null;
  } catch { return null; }
}

export function settleEvent(event, remote) {
  return transaction(connection => {
    if (connection.prepare('SELECT 1 FROM payment_events WHERE id = ?').get(event.id)) return 'duplicate';
    const payment = connection.prepare('SELECT * FROM payments WHERE order_id = ?').get(event.externalId);
    if (!payment || payment.provider !== 'PAYMEGATE') return 'unknown';
    const amount = String(remote?.amount ?? '');
    if (remote?.status !== 'PAID' || remote.orderUUID !== event.orderUUID || remote.externalId !== event.externalId
      || String(remote.currency).toUpperCase() !== 'USD' || !/^\d+(?:\.\d{1,2})?$/.test(amount)
      || Math.round(Number(amount) * 100) !== payment.amount || (payment.remote_id && payment.remote_id !== event.orderUUID)) return 'mismatch';
    connection.prepare('INSERT INTO payment_events VALUES (?, ?)').run(event.id, new Date().toISOString());
    if (payment.status === 'Paid') return 'duplicate';
    const now = new Date().toISOString();
    const paidTime = Date.parse(remote.paidAt ?? '');
    connection.prepare("UPDATE payments SET status = 'Paid', paid_at = ?, transaction_ref = ?, remote_id = ? WHERE order_id = ?")
      .run(Number.isFinite(paidTime) ? new Date(paidTime).toISOString() : now, String(remote.transactionRef || remote.paidTransactionUUID || event.orderUUID), event.orderUUID, event.externalId);
    const order = connection.prepare('SELECT status,total,items,customer FROM orders WHERE id = ?').get(event.externalId);
    const visit = connection.prepare('SELECT * FROM appointments WHERE order_id = ?').get(event.externalId);
    const conflict = order.status === 'Cancelled' || (visit && !['Awaiting payment','Expired','Cancelled'].includes(visitStatus(visit)));
    if (conflict || !reservePickup(connection,order)) {
      connection.prepare("UPDATE orders SET status = 'Payment review required' WHERE id = ?").run(event.externalId);
      queueOrderMail(connection, event.externalId, 'review');
      return 'review';
    }
    if (visit && visitStatus(visit)==='Awaiting payment') connection.prepare("UPDATE appointments SET status = 'Confirmed' WHERE order_id = ?").run(event.externalId);
    if (order.status !== 'Fulfilled') connection.prepare("UPDATE orders SET status = ? WHERE id = ?").run(payment.amount<order.total?'Deposit paid':'Paid',event.externalId);
    queueOrderMail(connection, event.externalId, 'paid');
    return 'paid';
  });
}

export async function reconcile(event) {
  if (db().prepare('SELECT 1 FROM payment_events WHERE id = ?').get(event.id)) return 'duplicate';
  if (!db().prepare("SELECT 1 FROM payments WHERE order_id = ? AND provider = 'PAYMEGATE'").get(event.externalId)) return 'unknown';
  return settleEvent(event, await api('/orders/' + event.orderUUID));
}
