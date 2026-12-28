'use server';

import { refresh } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cartLines, db, transaction } from '../lib/db.mjs';
import { adminSession, cookieOptions, token } from '../lib/session.mjs';
import { cartOptions, cartQuote } from '../lib/coupons.mjs';
import { slots, visitMinimum } from '../lib/appointments.mjs';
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
  const jar = await cookies();
  const id = jar.get('outlet_cart')?.value ?? token();
  const slug = read(form, 'slug');
  const date = read(form, 'date', 10);
  const time = read(form, 'time', 5);
  const quantity = Number(read(form, 'quantity'));
  const url = '/products/' + encodeURIComponent(slug) + '/warehouse-visit';
  const saved = transaction(connection => {
    const item = connection.prepare('SELECT id, inventory FROM products WHERE slug = ? AND active = 1 AND price >= 5000').get(slug);
    const slot = slots(date, connection).find(entry => entry.value === time);
    if (!item || item.inventory < visitMinimum || !slot || !Number.isInteger(quantity) || quantity < 1 || quantity > Math.min(item.inventory, 99)) return false;
    connection.prepare('INSERT INTO carts VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET items = excluded.items')
      .run(id, JSON.stringify([{ productId: item.id, quantity }]));
    connection.prepare('INSERT INTO cart_options (cart_id, visit) VALUES (?, ?) ON CONFLICT(cart_id) DO UPDATE SET visit = excluded.visit, offer = NULL')
      .run(id, JSON.stringify({ date, time, productId: item.id, quantity }));
    return true;
  });
  if (!saved) redirect(url + '?' + new URLSearchParams({ date, issue: 'slot' }));
  jar.set('outlet_cart', id, cookieOptions(60 * 60 * 24 * 30));
  redirect('/checkout');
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



