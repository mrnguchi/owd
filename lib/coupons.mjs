import { db } from './db.mjs';

export function couponFor(code, subtotal, connection = db(), now = new Date().toISOString()) {
  if (!code) return null;
  const coupon = connection.prepare('SELECT * FROM coupons WHERE code = ? AND active = 1').get(code);
  if (!coupon || subtotal < coupon.minimum || (coupon.starts && coupon.starts > now)
    || (coupon.ends && coupon.ends < now) || (coupon.usage_limit !== null && coupon.usage_count >= coupon.usage_limit)) return null;
  const discount = coupon.kind === 'PERCENTAGE' ? Math.round(subtotal * coupon.value / 10000) : coupon.value;
  return { ...coupon, discount: Math.min(subtotal, discount) };
}

export function cartOptions(id, connection = db()) {
  if (!id) return {};
  const row = connection.prepare('SELECT coupon, visit, offer FROM cart_options WHERE cart_id = ?').get(id);
  return row ? { coupon: row.coupon, offer: JSON.parse(row.offer) } : {};
}

export const standardFreight = (subtotal, pallets=1) => subtotal >= 490_000 ? 0 : pallets * 8500;

export function cartQuote(lines, options, connection = db()) {
  const subtotal = lines.reduce((sum, { item, quantity }) => sum + (item?.price ?? 0) * quantity, 0);
  const usable = couponFor(options.coupon, subtotal, connection);
  const floor = lines.reduce((sum, { item, quantity }) => sum + (item ? 5000 * quantity : 0), 0);
  const coupon = usable ? { ...usable, discount: Math.min(usable.discount, Math.max(0, subtotal - floor)) } : null;
  const pallets=lines.reduce((sum,line)=>sum+line.quantity,0);
  const shipping=options.visit || (options.delivery && options.delivery!=='freight_review') ? 0 : standardFreight(subtotal,pallets);
  const savings=lines.reduce((sum,{item,quantity})=>sum+(item?.regularPrice?(item.regularPrice-item.price)*quantity:0),0);
  return { subtotal, savings, coupon, pallets, shipping, total: subtotal + shipping - (coupon?.discount ?? 0) };
}



