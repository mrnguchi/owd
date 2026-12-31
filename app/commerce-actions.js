'use server';

import { refresh, revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cartLines, db, transaction } from '../lib/db.mjs';
import { adminSession } from '../lib/session.mjs';
import { cartOptions, cartQuote } from '../lib/coupons.mjs';
import {queueOrderMail} from '../lib/mail.mjs';
import { slots, visitStatus } from '../lib/appointments.mjs';
import { initiatePayment } from '../lib/paymegate.mjs';

const read = (form, name, length = 200) => String(form.get(name) ?? '').trim().slice(0, length);
const codeValue = (form, name = 'code') => read(form, name, 80).toUpperCase();
const amount = value => /^\d{1,8}(?:\.\d{1,2})?$/.test(value) ? Math.round(Number(value) * 100) : NaN;
const validCode = /^[A-Z0-9][A-Z0-9_-]{0,79}$/;

export async function chooseCoupon(form) {
  const id = (await cookies()).get('outlet_cart')?.value;
  if (!id && form.get('surface')==='drawer') return {ok:false};
  if (!id) redirect('/cart');
  const code = codeValue(form);
  const valid = transaction(connection => {
    if (form.get('remove') === 'yes') {
      connection.prepare('UPDATE cart_options SET coupon = NULL WHERE cart_id = ?').run(id);
      return true;
    }
    const lines = cartLines(id, connection);
    if (!validCode.test(code) || !lines.length || !cartQuote(lines, { coupon: code }, connection).coupon) return false;
    connection.prepare('INSERT INTO cart_options (cart_id, coupon) VALUES (?, ?) ON CONFLICT(cart_id) DO UPDATE SET coupon = excluded.coupon').run(id, code);
    return true;
  });
  if(form.get('surface')==='drawer'){
    refresh();
    return {ok:valid};
  }
  redirect(valid ? '/cart' : '/cart?issue=coupon');
}

export async function chooseOffer(form) {
  const id = (await cookies()).get('outlet_cart')?.value;
  if (!id) redirect('/cart');
  const value = amount(read(form, 'amount'));
  const message = read(form, 'message', 1200);
  const saved = transaction(connection => {
    if (form.get('remove') === 'yes') {
      connection.prepare('UPDATE cart_options SET offer = NULL WHERE cart_id = ?').run(id);
      return true;
    }
    if (cartLines(id, connection).length < 2 || cartOptions(id, connection).visit || (!message && !(value > 0))) return false;
    connection.prepare('INSERT INTO cart_options (cart_id, offer) VALUES (?, ?) ON CONFLICT(cart_id) DO UPDATE SET offer = excluded.offer')
      .run(id, JSON.stringify({ value: value > 0 ? value : null, message }));
    return true;
  });
  redirect(saved ? '/cart' : '/cart?issue=offer');
}

export async function chooseSlot(form) {
  const cart = (await cookies()).get('outlet_cart')?.value;
  const id = read(form,'id');
  if (!cart || !/^[a-f0-9]{64}$/.test(id)) redirect('/cart');
  const date = read(form,'date');
  const time = read(form,'time');
  const saved = transaction(connection => {
    const order = connection.prepare('SELECT status, items, customer FROM orders WHERE id=? AND cart_id=?').get(id,cart);
    if (!order || !['Paid','Pending review','Confirmed'].includes(order.status)) return false;
    const payment = connection.prepare('SELECT status,amount FROM payments WHERE order_id=?').get(id);
    const existing = connection.prepare('SELECT * FROM appointments WHERE order_id=?').get(id);
    const slot = slots(date,connection).find(t=>t.value===time);
    if (!payment || !['Paid','Pending','Open'].includes(payment.status) || !slot || (existing && !['Expired','Cancelled'].includes(visitStatus(existing)))) return false;
    const item = JSON.parse(order.items)[0];
    if (!item || !connection.prepare('SELECT 1 FROM products WHERE id=?').get(item.id)) return false;
    const paid = payment.status==='Paid';
    const cash = !paid && JSON.parse(order.customer).paymentPreference==='Cash at warehouse';
    connection.prepare(`INSERT INTO appointments(order_id,product_id,start,end,expires,status,amount)
      VALUES(?,?,?,?,?,?,?) ON CONFLICT(order_id) DO UPDATE SET start=excluded.start,end=excluded.end,
      expires=excluded.expires,status=excluded.status,amount=excluded.amount`)
      .run(id,item.id,slot.start,slot.end,new Date(Date.now()+(cash?86400000:7200000)).toISOString(),paid?'Confirmed':cash?'Cash requested':'Awaiting payment',payment.amount);
    queueOrderMail(connection,id,'visit');
    queueOrderMail(connection,id,'admin_visit');
    return true;
  });
  revalidatePath('/order-confirmation/'+id);
  redirect('/order-confirmation/'+id+(saved?'?booked=1':'?issue=slot')+'#appointment');
}

export async function requestCash(form) {
  const id=read(form,'id'), cart=(await cookies()).get('outlet_cart')?.value;
  if(!cart || !/^[a-f0-9]{64}$/.test(id)) redirect('/orders');
  const saved=transaction(c=>{
    const order=c.prepare("SELECT customer,total FROM orders WHERE id=? AND cart_id=? AND status IN ('Pending review','Confirmed')").get(id,cart);
    const visit=c.prepare('SELECT * FROM appointments WHERE order_id=?').get(id);
    if(!order || !visit || visitStatus(visit)!=='Awaiting payment' || visit.start!==read(form,'previous') || Date.parse(visit.start)<=Date.now()) return false;
    if(!c.prepare("UPDATE payments SET amount=? WHERE order_id=? AND provider='MANUAL' AND status='Pending'").run(order.total,id).changes) return false;
    const customer=JSON.parse(order.customer);
    customer.originalPreference=customer.paymentPreference;
    customer.paymentPreference='Cash at warehouse';
    c.prepare('UPDATE orders SET customer=? WHERE id=?').run(JSON.stringify(customer),id);
    c.prepare("UPDATE appointments SET status='Cash requested',amount=?,expires=? WHERE order_id=?").run(order.total,new Date(Math.min(Date.parse(visit.start),Date.now()+86400000)).toISOString(),id);
    queueOrderMail(c,id,'visit');
    queueOrderMail(c,id,'admin_visit');
    return true;
  });
  redirect('/order-confirmation/'+id+(saved?'':'?issue=cash')+'#appointment');
}

export async function clearVisit() {
  const id = (await cookies()).get('outlet_cart')?.value;
  if (id) db().prepare('UPDATE cart_options SET visit = NULL WHERE cart_id = ?').run(id);
  redirect('/cart');
}

export async function startPayment(form) {
  const id = read(form, 'id', 64);
  const cartId = (await cookies()).get('outlet_cart')?.value;
  if (!/^[a-f0-9]{64}$/.test(id) || !cartId || !db().prepare('SELECT 1 FROM orders WHERE id = ? AND cart_id = ?').get(id, cartId)) redirect('/cart');
  const url = await initiatePayment(id, cartId);
  redirect(url || '/order-confirmation/' + id + '?payment=review');
}

export async function saveCoupon(form) {
  if (!(await adminSession())) redirect('/login');
  const code = codeValue(form);
  if (!validCode.test(code)) redirect('/admin/coupons?issue=details');
  const name = read(form, 'name');
  const kind = read(form, 'kind');
  const value = amount(read(form, 'value'));
  const minimum = amount(read(form, 'minimum') || '0');
  const limitField = read(form, 'limit');
  const limit = limitField ? Number(limitField) : null;
  const starts = read(form, 'starts');
  const ends = read(form, 'ends');
  const time = value => !value ? null : new Date(value + 'Z');
  const start = time(starts);
  const end = time(ends);
  if (!name || !['PERCENTAGE', 'FIXED_AMOUNT'].includes(kind) || !(value > 0)
    || (kind === 'PERCENTAGE' && value > 10000) || !Number.isSafeInteger(minimum)
    || (limit !== null && (!Number.isSafeInteger(limit) || limit < 1))
    || (start && !Number.isFinite(start.getTime())) || (end && !Number.isFinite(end.getTime()))
    || (start && end && start > end)) redirect('/admin/coupons?issue=details');
  db().prepare(`
    INSERT INTO coupons (code, name, kind, value, minimum, usage_limit, starts, ends, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET name=excluded.name, kind=excluded.kind, value=excluded.value, minimum=excluded.minimum,
    usage_limit=excluded.usage_limit, starts=excluded.starts, ends=excluded.ends, active=excluded.active
  `).run(code, name, kind, value, minimum, limit, start?.toISOString() ?? null, end?.toISOString() ?? null, form.has('active') ? 1 : 0);
  redirect('/admin/coupons/' + encodeURIComponent(code));
}

export async function deleteCoupon(form) {
  if (!(await adminSession())) redirect('/login');
  const code = codeValue(form);
  db().prepare('UPDATE coupons SET active = 0 WHERE code = ?').run(code);
  redirect('/admin/coupons');
}




export async function manageVisit(form) {
  if (!(await adminSession())) redirect('/login');
  const id = read(form,'id');
  const saved = transaction(connection => {
    const current = connection.prepare('SELECT * FROM appointments WHERE order_id=?').get(id);
    if (!current || current.start!==read(form,'previous') || Date.parse(current.start)<=Date.now()
      || !['Confirmed','Awaiting payment','Cash requested'].includes(visitStatus(current))) return false;
    if (form.get('approveCash')==='yes') {
      if(current.status!=='Cash requested' || !connection.prepare("SELECT 1 FROM payments WHERE order_id=? AND provider='MANUAL' AND status='Pending'").get(id)) return false;
      connection.prepare("UPDATE appointments SET status='Confirmed' WHERE order_id=?").run(id);
      queueOrderMail(connection,id,'visit');
    } else if (form.get('cancel')==='yes') {
      connection.prepare("UPDATE appointments SET status='Cancelled' WHERE order_id=?").run(id);
      queueOrderMail(connection,id,'visit_cancel');
    } else {
      const slot=slots(read(form,'date'),connection).find(t=>t.value===read(form,'time'));
      if (!slot) return false;
      connection.prepare('UPDATE appointments SET start=?,end=? WHERE order_id=?').run(slot.start,slot.end,id);
      queueOrderMail(connection,id,'visit_move');
    }
    return true;
  });
  redirect('/admin/appointments?'+(saved?'saved=1':'issue=slot'));
}
