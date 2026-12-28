import { createHash } from 'node:crypto';
import { money } from './db.mjs';
import { visitTime } from './appointments.mjs';

export function queueOrderMail(connection, id, stage) {
  const order = connection.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  const customer = JSON.parse(order.customer);
  const items = JSON.parse(order.items);
  const payment = connection.prepare('SELECT * FROM payments WHERE order_id = ?').get(id);
  const visit = connection.prepare('SELECT * FROM appointments WHERE order_id = ?').get(id);
  const ref = id.slice(0, 12).toUpperCase();
  const subject = { received: 'Order received', admin_new: 'New store order', paid: 'Payment received', shipped: 'Order fulfilled', review: 'Payment requires review' }[stage];
  const recipient = ['admin_new', 'review'].includes(stage) ? process.env.ORDER_EMAIL_ADMIN : customer.email;
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) return;
  const key = createHash('sha256').update([id, stage, recipient.toLowerCase()].join(':')).digest('hex');
  const details = items.map(item => item.quantity + ' × ' + item.title + ' – ' + money(item.price * item.quantity));
  const notes = [];
  if(customer.shippingCents)details.push('Standard U.S. shipping '+money(customer.shippingCents));
  if(customer.paymentPreference && ['received','admin_new'].includes(stage)) notes.push('Payment preference: '+customer.paymentPreference+'. Contact our team for payment instructions.');
  if (stage === 'received' && payment?.status !== 'Paid') notes.push('Your order has been received and is awaiting payment or review.');
  if (stage === 'paid' && payment) notes.push('Payment received: ' + money(payment.amount) + '. Balance: ' + money(order.total - payment.amount) + '.');
  if (visit) notes.push('Warehouse visit: ' + visitTime(visit.start) + ' (' + visit.status.toLowerCase() + ').');
  const body = ['Outlet Wholesale Distributors', 'Order ' + ref, '', ...details, '', 'Order total ' + money(order.total), ...notes].join('\n');
  connection.prepare(`INSERT OR IGNORE INTO mail_queue (id, order_id, stage, recipient, subject, body, created)
     VALUES (?, ?, ?, ?, ?, ?, ?)`).run(key, id, stage, recipient, subject + ' · ' + ref, body, new Date().toISOString());
}


