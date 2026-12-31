'use server';

import {canShip} from '../lib/destinations.mjs';
import { manualMethods } from '../lib/manual-methods.mjs';
import countries from 'country-list';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cartItems, cartLines, db, transaction } from '../lib/db.mjs';
import { adminSession, cookieOptions, passwordMatches, token } from '../lib/session.mjs';

import { cartOptions, cartQuote } from '../lib/coupons.mjs';
import {reservePickup} from '../lib/pickup.mjs';
import { appointmentDue, visitStatus } from '../lib/appointments.mjs';
import { initiatePayment, paymentsEnabled } from '../lib/paymegate.mjs';
import { queueOrderMail } from '../lib/mail.mjs';
import { checkAccount } from '../lib/admin-accounts.mjs';
const field = (form, key, max = 200) => String(form.get(key) ?? '').trim().slice(0, max);
const integer = (form, key) => {
  const value = field(form, key);
  return /^\d+$/.test(value) ? Number(value) : NaN;
};
const contact = form => ({
  name: field(form, 'name'), email: field(form, 'email', 254), phone: field(form, 'phone', 40),
});
const validContact = details => details.name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.email);

export async function changeCart(form) {
  const jar = await cookies();
  const id = jar.get('outlet_cart')?.value ?? token();
  const productId = field(form, 'product');
  const quantity = integer(form, 'quantity');
  const add = form.get('mode') === 'add';
  const saved = transaction(connection => {
    const existing = cartItems(id, connection);
    const prior = existing.find(line => line.productId === productId);
    const next = quantity + (add ? prior?.quantity ?? 0 : 0);
    const item = connection.prepare('SELECT inventory FROM products WHERE id = ? AND active = 1 AND price >= 5000').get(productId);
    if (!Number.isSafeInteger(next) || next < 0 || (next > 0 && (!item || next > item.inventory || next > 99))) return false;
    const items = existing.filter(line => next || line.productId !== productId)
      .map(line => line.productId === productId ? { productId, quantity: next } : line);
    if (next && !prior) items.push({ productId, quantity: next });
    connection.prepare('INSERT INTO carts VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET items = excluded.items').run(id, JSON.stringify(items));
    if (!items.length) connection.prepare('DELETE FROM cart_options WHERE cart_id = ?').run(id);
    else if (items.length < 2) connection.prepare('UPDATE cart_options SET offer = NULL WHERE cart_id = ?').run(id);
    return true;
  });
  jar.set('outlet_cart', id, cookieOptions(60 * 60 * 24 * 30));
  if(form.get('surface')==='drawer') return {ok:saved};
  redirect(saved ? (add ? '/cart?added=1' : '/cart') : '/cart?issue=stock');
}

export async function placeOrder(form) {
  const id = (await cookies()).get('outlet_cart')?.value;
  const customer = {
    ...contact(form), address: field(form, 'address'), city: field(form, 'city'),
    state: field(form, 'state'), postalCode: field(form, 'postalCode'), notes: field(form, 'notes', 1600),
    company: field(form, 'company'), country: field(form, 'country', 2).toUpperCase(),
  };
  if (!id || !validContact(customer) || form.get('terms') !== 'yes') redirect('/checkout?issue=details');
  const destination = field(form, 'delivery');
  const separate = form.get('billingMode')==='separate';
  const billing = separate ? {
    name:field(form,'billingName'),email:field(form,'billingEmail'),phone:field(form,'billingPhone'),company:field(form,'billingCompany'),
    address:field(form,'billingAddress'),city:field(form,'billingCity'),state:field(form,'billingState'),
    postalCode:field(form,'billingPostal'),country:field(form,'billingCountry').toUpperCase()
  } : {...customer};
  if(!countries.getName(customer.country)||!countries.getName(billing.country)||
    (separate&&(!validContact(billing)||!billing.phone||!billing.address||!billing.city||!billing.state||!billing.postalCode))) redirect('/checkout?issue=details');
  customer.billingSame=!separate;
  if(separate) customer.billing=billing;
  const selected=field(form,'payment');
  const preference=manualMethods(customer.country,billing.country).find(([key])=>key===selected);
  if(preference) customer.paymentPreference=preference[1];
  const method=preference?'MANUAL':selected;
  const orderId = token();
  const result = transaction(connection => {
    const lines = cartLines(id, connection);
    if (!lines.length || lines.some(({ item, quantity }) => !item || item.inventory < quantity)) return 'stock';
    const options = cartOptions(id, connection);
    const quote = cartQuote(lines, {...options,delivery:destination}, connection);
    if (form.get('reviewedSubtotal')!==String(quote.subtotal)) return 'price';
    customer.shippingCents=quote.shipping;
    if (options.coupon && !quote.coupon) return 'coupon';
    const delivery = destination;
    if(delivery!=='warehouse_pickup'&&!canShip(customer.country))return 'destination';
    if (!['freight_review', 'warehouse_pickup', 'export_coordination'].includes(delivery)
      || !/^[A-Z]{2}$/.test(customer.country)
      || (delivery === 'freight_review' && customer.country !== 'US')
      || (delivery !== 'warehouse_pickup' && (!customer.address || !customer.city || !customer.state || !customer.postalCode))) return 'details';
    customer.pickupDeposit = delivery==='warehouse_pickup' && quote.total>0;
    const payable = customer.pickupDeposit ? appointmentDue(quote.total) : quote.total;
    const manualOnly = delivery === 'export_coordination' || Boolean(options.offer);
    if (!['MANUAL', 'PAYMEGATE'].includes(method) || (method === 'PAYMEGATE' && (!paymentsEnabled() || manualOnly))) return 'details';
    const provider = payable > 0 ? method : 'NONE';
    const paid = !payable && !manualOnly;
    const items = lines.map(({ item, quantity }) => ({ id: item.id, title: item.title, price: item.price, ...(item.regularPrice?{regularPrice:item.regularPrice}:{}), quantity }));
    const reduceStock = connection.prepare('UPDATE products SET inventory = inventory - ? WHERE id = ?');
    if (!customer.pickupDeposit) for (const item of items) reduceStock.run(item.quantity, item.id);
    const now = new Date();
    connection.prepare('INSERT INTO orders (id, cart_id, customer, items, total, created, status) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(orderId, id, JSON.stringify(customer), JSON.stringify(items), quote.total, now.toISOString(), paid ? 'Paid' : 'Pending review');
    connection.prepare('INSERT INTO order_options VALUES (?, ?, ?, ?, ?, ?)')
      .run(orderId, quote.subtotal, quote.coupon?.discount ?? 0, quote.coupon?.code ?? null, delivery, options.offer ? JSON.stringify(options.offer) : null);
    if (quote.coupon) connection.prepare('UPDATE coupons SET usage_count = usage_count + 1 WHERE code = ?').run(quote.coupon.code);
    connection.prepare('INSERT INTO payments (order_id, amount, provider, status, paid_at) VALUES (?, ?, ?, ?, ?)')
      .run(orderId, payable, provider, paid ? 'Paid' : 'Pending', paid ? now.toISOString() : null);
    connection.prepare('DELETE FROM carts WHERE id = ?').run(id);
    connection.prepare('DELETE FROM cart_options WHERE cart_id = ?').run(id);
    queueOrderMail(connection, orderId, 'received');
    queueOrderMail(connection, orderId, 'admin_new');
    if (paid) queueOrderMail(connection, orderId, 'paid');
    return provider === 'PAYMEGATE' ? 'pay' : 'saved';
  });
  if(result==='destination')redirect('/checkout?issue=destination');
  if (result === 'stock' || result === 'coupon') redirect('/cart?issue=' + result);
  if (result === 'pay') {
    const url = await initiatePayment(orderId, id);
    redirect(url || '/order-confirmation/' + orderId + '?payment=review');
  }
  if (result !== 'saved') redirect('/checkout?issue=' + result);
  redirect('/order-confirmation/' + orderId);
}

export async function inquiry(form) {
  const requestedProduct = field(form, 'product');
  const product = requestedProduct && db().prepare('SELECT title, slug FROM products WHERE id = ? AND active = 1 AND inventory > 0 AND price >= 5000').get(requestedProduct);
  const target = product ? '/products/' + encodeURIComponent(product.slug) + '/warehouse-visit' : '/contact-us';
  const details = { ...contact(form), company:field(form,'company'), topic:field(form,'topic',80), reference:field(form,'reference'), message: field(form, 'message', 4000), ...(product ? { product: product.title, productId: requestedProduct } : {}) };
  if (!validContact(details) || !details.message || (requestedProduct && !product)) redirect(target + '?issue=details');
  transaction(connection => {
    const id = token();
    const created = new Date().toISOString();
    const subject = product ? 'Warehouse visit request' : 'Contact';
    connection.prepare('INSERT INTO messages VALUES (?, ?, ?, ?)').run(id, subject, JSON.stringify(details), created);
    const recipient = process.env.ORDER_EMAIL_ADMIN;
    if (recipient) {
      const body = Object.entries(details).filter(([, value]) => value).map(([key, value]) => key + ': ' + value).join('\n');
      connection.prepare('INSERT INTO mail_queue (id, stage, recipient, subject, body, created) VALUES (?, ?, ?, ?, ?, ?)')
        .run(id, 'inquiry', recipient, 'OWD · ' + subject, body, created);
    }
  });
  redirect(target + (product?'?sent=1':'?sent=1#message'));
}

const loginAttempts = new Map();
export async function login(form) {
  const requestHeaders = await headers();
  const key = requestHeaders.get('x-forwarded-for')?.split(',').at(-1)?.trim() || 'local';
  const now = Date.now();
  for (const [address, entry] of loginAttempts) {
    if (entry.until <= now) loginAttempts.delete(address);
  }
  const attempt = loginAttempts.get(key) ?? { count: 0, until: now + 600_000 };
  if (attempt.count >= 8) redirect('/login?issue=limit');
  const email = field(form, 'email', 254).toLowerCase();
  const password = String(form.get('password') ?? '').slice(0, 1024);
  const account = email ? await checkAccount(email, password) : null;
  if (!(email ? account : passwordMatches(password))) {
    loginAttempts.set(key, { ...attempt, count: attempt.count + 1 });
    redirect('/login?issue=password');
  }
  loginAttempts.delete(key);
  const jar = await cookies();
  const id = token();
  const old = jar.get('outlet_admin')?.value;
  if (old) {
    db().prepare('DELETE FROM sessions WHERE id = ?').run(old);
    db().prepare('DELETE FROM admin_account_sessions WHERE id = ?').run(old);
  }
  db().prepare('DELETE FROM sessions WHERE expires <= ?').run(now);
  db().prepare('DELETE FROM admin_account_sessions WHERE expires <= ?').run(now);
  if (account) db().prepare('INSERT INTO admin_account_sessions VALUES (?, ?, ?)').run(id, account, now + 28_800_000);
  else db().prepare('INSERT INTO sessions VALUES (?, ?)').run(id, now + 28_800_000);
  jar.set('outlet_admin', id, cookieOptions(28_800));
  redirect('/admin/dashboard');
}

export async function logout() {
  const id = await adminSession();
  if (id) {
    db().prepare('DELETE FROM sessions WHERE id = ?').run(id);
    db().prepare('DELETE FROM admin_account_sessions WHERE id = ?').run(id);
  }
  (await cookies()).delete('outlet_admin');
  redirect('/login');
}

export async function updateOrder(form) {
  if (!(await adminSession())) redirect('/login');
  const id = field(form, 'id');
  let status = field(form, 'status');
  transaction(connection => {
    const row = connection.prepare('SELECT items, status, total, customer FROM orders WHERE id = ?').get(id);
    if (!row || row.status === status || ['Cancelled', 'Fulfilled', 'Payment review required'].includes(row.status)) return;
    const payment = connection.prepare('SELECT * FROM payments WHERE order_id = ?').get(id);
    const visit = connection.prepare('SELECT * FROM appointments WHERE order_id = ?').get(id);
    if (status === 'Cancelled' && row.status !== 'Paid' && !['Paid', 'Creating', 'Open', 'Review'].includes(payment?.status)) {
      const restore = connection.prepare('UPDATE products SET inventory = inventory + ? WHERE id = ?');
      if (!JSON.parse(row.customer).pickupDeposit) for (const item of JSON.parse(row.items)) restore.run(item.quantity, item.id);
      const options = connection.prepare('SELECT coupon FROM order_options WHERE order_id = ?').get(id);
      if (options?.coupon) connection.prepare('UPDATE coupons SET usage_count = MAX(0, usage_count - 1) WHERE code = ?').run(options.coupon);
      connection.prepare("UPDATE appointments SET status = 'Cancelled' WHERE order_id = ?").run(id);
      connection.prepare("UPDATE payments SET status = 'Cancelled' WHERE order_id = ?").run(id);
    } else if (status==='Collect balance' && row.status==='Deposit paid' && payment?.status==='Paid' && row.total>payment.amount) {
      connection.prepare('INSERT INTO pickup_balances VALUES (?,?,?)').run(id,row.total-payment.amount,new Date().toISOString());
      connection.prepare("UPDATE orders SET status='Paid' WHERE id=?").run(id);
      queueOrderMail(connection,id,'balance');
      return;
    } else if ((status === 'Paid' || status==='Record deposit') && payment?.provider === 'MANUAL' && payment.status === 'Pending' && (!visit || ['Awaiting payment','Confirmed','Expired','Cancelled','Cash requested'].includes(visitStatus(visit)))) {
      connection.prepare("UPDATE payments SET status = 'Paid', paid_at = ? WHERE order_id = ?").run(new Date().toISOString(), id);
      if (!reservePickup(connection,row)) {
        connection.prepare("UPDATE orders SET status='Payment review required' WHERE id=?").run(id);
        queueOrderMail(connection,id,'review');
        return;
      }
      status=payment.amount<row.total?'Deposit paid':'Paid';
      if (visit && ['Awaiting payment','Cash requested'].includes(visitStatus(visit))) connection.prepare("UPDATE appointments SET status = 'Confirmed' WHERE order_id = ?").run(id);
    } else if (!(status === 'Fulfilled' && row.status === 'Paid')) {
      return;
    }
    connection.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
    if (['Deposit paid','Paid'].includes(status)) queueOrderMail(connection, id, 'paid');
    if (status === 'Fulfilled') queueOrderMail(connection, id, 'shipped');
  });
  redirect('/admin/orders/' + encodeURIComponent(id));
}















