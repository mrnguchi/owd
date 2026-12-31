import { holidaySavings } from './holiday.mjs';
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
  const cash=customer.paymentPreference==='Cash at warehouse' && payment?.status==='Pending';
  const partial=payment?.amount<order.total;
  const subject = { balance:'Paid in full', visit_cancel:'Warehouse appointment cancelled', visit_move:'New warehouse appointment time', visit: visit?.status==='Confirmed'?'Warehouse visit confirmed':cash?'Cash visit requested':'Warehouse time held for two hours', admin_visit:cash?'Cash visit awaiting approval':'Warehouse visit scheduled', received: 'Order received', admin_new: 'New store order', paid: partial?'Deposit received':'Payment received', shipped: 'Order fulfilled', review: 'Payment requires review' }[stage];
  const recipient = ['admin_new', 'review','admin_visit'].includes(stage) ? process.env.ORDER_EMAIL_ADMIN : customer.email;
  if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) return;
  const key = createHash('sha256').update([id, stage.includes('visit')?stage+visit.start+visit.expires+Date.now():stage, recipient.toLowerCase()].join(':')).digest('hex');
  const details = items.map(item => item.quantity + ' × ' + item.title + ' – ' + money(item.price * item.quantity));
  const notes = [];
  if(holidaySavings(items)) notes.push('Holiday savings included (15% on eligible lots): '+money(holidaySavings(items)));
  if(customer.shippingCents)details.push('Standard U.S. shipping '+money(customer.shippingCents));
  if(cash && visit?.status==='Confirmed' && stage!=='visit_cancel') notes.push('Cash at warehouse. Full amount due in person: '+money(order.total)+'. '+(visit?.status==='Confirmed'?'Your visit is approved.':'Wait for staff approval before traveling.'),visit?.status==='Cash requested'?'Approval deadline: '+visitTime(visit.expires):'');
  if(!cash && customer.paymentPreference && ['received','admin_new'].includes(stage)) notes.push('Payment preference: '+customer.paymentPreference+'. Contact our team for payment instructions.');
  if (stage === 'received' && payment?.status !== 'Paid') notes.push('Your order has been received and is awaiting payment or review.');
  if(stage==='balance') notes.push('Balance received: '+money(order.total-payment.amount)+'. Paid in full.');
  if(customer.pickupDeposit && stage==='received') notes.push('Pickup deposit (50%): '+money(payment.amount)+'. Balance at pickup: '+money(order.total-payment.amount)+'. Stock is reserved after payment and availability are verified.');
  if(stage==='review') notes.push('Check payment, inventory and appointment availability before confirming this order.');
  if(stage==='paid' && partial) notes.push('Your merchandise is reserved. Select a time on your order page if you have not booked yet. Pay the balance at pickup before collecting your order.');
  if (stage === 'paid' && payment) notes.push('Payment received: ' + money(payment.amount) + '. Balance: ' + money(order.total - payment.amount) + '.');
  if(stage==='received'&&!customer.pickupDeposit) notes.push('Schedule a warehouse visit on your order confirmation page or return to the homepage in the same browser.');
  if(['visit','visit_move'].includes(stage) && visit.status==='Awaiting payment') notes.push('Payment must be confirmed by '+visitTime(visit.expires)+'. Wait for confirmation before traveling.');
  if(stage==='visit_cancel') notes.push('Only the visit was cancelled. Your order is unchanged.');
  if (visit && !(stage==='paid' && visit.status==='Cancelled') && !(stage==='paid' && visit.status==='Awaiting payment' && Date.parse(visit.expires)<=Date.now())) notes.push('Warehouse visit: ' + visitTime(visit.start) + ' (' + visit.status.toLowerCase() + ').');
  const body = ['Outlet Wholesale Distributors', 'Order ' + ref, '', ...details, '', 'Order total ' + money(order.total), ...notes].join('\n');
  connection.prepare(`INSERT OR IGNORE INTO mail_queue (id, order_id, stage, recipient, subject, body, created)
     VALUES (?, ?, ?, ?, ?, ?, ?)`).run(key, id, stage, recipient, subject + ' · ' + ref, body, new Date().toISOString());
}


