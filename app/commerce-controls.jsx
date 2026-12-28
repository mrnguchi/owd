import { db, money } from '../lib/db.mjs';
import { slots, visitStatus, visitTime } from '../lib/appointments.mjs';
import { chooseCoupon, chooseOffer, chooseSlot, clearVisit, deleteCoupon, saveCoupon, startPayment } from './commerce-actions';
import { paymentsEnabled } from '../lib/paymegate.mjs';
import { notFound } from 'next/navigation';

export function VisitCalendar({ item, query }) {
  const date = typeof query.date === 'string' ? query.date : '';
  const availability = slots(date);
  return <main className="jax-shell page-content">
    <h1>Schedule a warehouse visit</h1>
    <p><a href={'/products/' + item.slug}>{item.title}</a></p>
    <p>Visits are 50 minutes on weekdays and require at least 45 hours’ notice. Times are Pacific. Checkout saves your selected time for two hours while payment is pending.</p>
    {query.issue && <p className="notice" role="alert">That slot or quantity is unavailable. Choose another time.</p>}
    <form className="controls" method="get"><label>Visit date<input type="date" name="date" defaultValue={date} required /></label><button className="jax-btn">Show times</button></form>
    {date && (availability.length ? <form className="form" action={chooseSlot}>
      <input type="hidden" name="slug" value={item.slug} /><input type="hidden" name="date" value={date} />
      <label>Available time<select name="time" required>{availability.map(slot => <option key={slot.value} value={slot.value}>{slot.label}</option>)}</select></label>
      <label>Quantity<input type="number" name="quantity" min="1" max={Math.min(99, item.inventory)} defaultValue="1" required /></label>
      <p>Selecting a visit replaces the current cart with this lot and quantity.</p>
      <button className="jax-btn">Continue to checkout</button>
    </form> : <p>No times are available on this date.</p>)}
  </main>;
}

export function CartOptions({ options, quote, count, drawer }) {
  return <div className="stack">
    {!drawer && options.visit && <form action={clearVisit}><p>Warehouse visit selected for {options.visit.date} at {options.visit.time} Pacific.</p><button>Remove visit</button></form>}
    {options.coupon && !quote.coupon && <p className="notice">The selected coupon is no longer valid for this cart.</p>}
    <form key={options.coupon||"none"} action={chooseCoupon} className="couponEntry">
      <label>Coupon code<input name="code" placeholder="Enter coupon code" required maxLength="80" readOnly={!!options.coupon} defaultValue={options.coupon ?? ''} /></label>
      {options.coupon?<button name="remove" value="yes">Remove</button>:<button>Apply</button>}
    </form>
    {quote.coupon&&<small role="status">Coupon applied. You save {money(quote.coupon.discount)}.</small>}
    {!drawer && count >= 2 && !options.visit && <details open={!!options.offer}><summary>Make an offer</summary><form action={chooseOffer} className="form">
      <label>Offer amount (USD)<input name="amount" type="number" min="0" step=".01" defaultValue={options.offer?.value ? (options.offer.value / 100).toFixed(2) : ''} /></label>
      <label>Offer message<textarea name="message" maxLength="1200" defaultValue={options.offer?.message} /></label>
      <button>Save offer for review</button>{options.offer && <button name="remove" value="yes">Remove offer</button>}
    </form></details>}
  </div>;
}

export function OrderTotals({ quote }) {
  return <><p>Subtotal {money(quote.subtotal)}</p>{quote.coupon && <p>Coupon {quote.coupon.code} −{money(quote.coupon.discount)}</p>}<p><strong>Total {money(quote.total)}</strong></p></>;
}

export function OrderCommerce({ id, buyer = false, issue = false }) {
  const context = db().prepare('SELECT * FROM order_options WHERE order_id = ?').get(id);
  const payment = db().prepare('SELECT * FROM payments WHERE order_id = ?').get(id);
  const visit = db().prepare('SELECT * FROM appointments WHERE order_id = ?').get(id);
  const order = db().prepare('SELECT status, customer FROM orders WHERE id = ?').get(id);
  const customer=JSON.parse(order?.customer||'{}');
  const appointment = visit && visitStatus(visit);
  const canPay = buyer && order?.status === 'Pending review' && payment?.provider === 'PAYMEGATE'
    && ['Pending', 'Open'].includes(payment.status) && paymentsEnabled() && (!visit || appointment === 'Awaiting payment');
  const offer = context?.offer && JSON.parse(context.offer);
  return <>
    {customer.shippingCents>0&&<p>Standard U.S. shipping · {money(customer.shippingCents)}</p>}
    {customer.paymentPreference&&<p>Payment preference · {customer.paymentPreference}. {buyer&&payment?.status==='Pending'&&<a href="/contact-us"><u>Contact support for payment instructions</u></a>}</p>}
    {context?.discount > 0 && <p>Coupon {context.coupon} −{money(context.discount)}</p>}
    {offer && <p>Buyer offer for review{offer.value ? ' · ' + money(offer.value) : ''}{offer.message ? ' · ' + offer.message : ''}</p>}
    {visit && <p>Warehouse visit: {visitTime(visit.start)} · {appointment}. {appointment === 'Awaiting payment' && 'The slot is held until ' + visitTime(visit.expires) + '.'}</p>}
    {payment && <p>Payment: {payment.status} · {money(payment.amount)}{payment.provider === 'PAYMEGATE' && ' via PayMeGate'}{!buyer && payment.remote_id && ' · Provider order ' + payment.remote_id}</p>}
    {issue && <p className="notice">The payment session is unavailable. Contact the store to review this order.</p>}
    {canPay && <form action={startPayment}><input type="hidden" name="id" value={id} /><button className="jax-btn">Pay {money(payment.amount)}</button></form>}
  </>;
}

export function CouponAdmin({ id, query }) {
  const entry = id && id !== 'new' ? db().prepare('SELECT * FROM coupons WHERE code = ?').get(id) : null;
  if (id && id !== 'new' && !entry) notFound();
  const asCurrency = value => ((value ?? 0) / 100).toFixed(2);
  return <>
    <h1>{id ? (entry ? 'Edit coupon' : 'Create coupon') : 'Coupons'}</h1>
    {query.issue && <p role="alert" className="notice">Check the code, value, usage limit and validity dates.</p>}
    {id ? <>
      <form className="form" action={saveCoupon}>
        <label>Code<input name="code" defaultValue={entry?.code} readOnly={Boolean(entry)} required maxLength="80" /></label>
        <label>Name<input name="name" defaultValue={entry?.name} required /></label>
        <label>Type<select name="kind" defaultValue={entry?.kind}><option value="PERCENTAGE">Percentage</option><option value="FIXED_AMOUNT">Fixed USD amount</option></select></label>
        <label>Value<input type="number" name="value" min=".01" step=".01" defaultValue={entry ? asCurrency(entry.value) : ''} required /></label>
        <label>Minimum subtotal (USD)<input type="number" name="minimum" min="0" step=".01" defaultValue={asCurrency(entry?.minimum)} /></label>
        <label>Usage limit<input type="number" name="limit" min="1" defaultValue={entry?.usage_limit ?? ''} /></label>
        <label>Starts (UTC)<input type="datetime-local" name="starts" defaultValue={entry?.starts?.slice(0, 16)} /></label>
        <label>Ends (UTC)<input type="datetime-local" name="ends" defaultValue={entry?.ends?.slice(0, 16)} /></label>
        <label><span><input type="checkbox" name="active" defaultChecked={!entry || Boolean(entry.active)} /> Active</span></label>
        <button className="jax-btn">Save coupon</button>
      </form>
      {entry && <form action={deleteCoupon} className="controls"><input type="hidden" name="code" value={entry.code} /><button>Deactivate coupon</button></form>}
    </> : <><a href="/admin/coupons/new">Create coupon</a>{db().prepare('SELECT * FROM coupons ORDER BY code').all().map(coupon => <div className="line" key={coupon.code}><a href={'/admin/coupons/' + coupon.code}>{coupon.code} · {coupon.name}</a><span>{coupon.active ? 'Active' : 'Inactive'} · {coupon.usage_count} uses</span></div>)}</>}
  </>;
}

export function AppointmentsAdmin() {
  const visits = db().prepare('SELECT appointments.*, products.title FROM appointments JOIN products ON products.id = appointments.product_id ORDER BY start DESC').all();
  return <><h1>Appointments</h1>{visits.length ? visits.map(visit => <div className="line" key={visit.order_id}><a href={'/admin/orders/' + visit.order_id}>{visit.title}</a><span>{visitTime(visit.start)} · {visitStatus(visit)}</span></div>) : <p>No appointments yet.</p>}</>;
}

export function EmailAdmin() {
  const entries = db().prepare('SELECT id, subject, recipient, status, attempts FROM mail_queue ORDER BY created DESC LIMIT 200').all();
  return <><h1>Order email</h1>{entries.length ? entries.map(mail => <div className="line" key={mail.id}><span>{mail.subject} · {mail.recipient}</span><span>{mail.status} · {mail.attempts} attempts</span></div>) : <p>No email queued yet.</p>}</>;
}








