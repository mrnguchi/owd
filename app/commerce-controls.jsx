import {Picker} from './shop-controls';
import { db, money } from '../lib/db.mjs';
import { slots, visitStatus, visitTime } from '../lib/appointments.mjs';
import { manageVisit, chooseCoupon, chooseOffer, chooseSlot, clearVisit, deleteCoupon, saveCoupon, startPayment } from './commerce-actions';
import { paymentsEnabled } from '../lib/paymegate.mjs';
import { notFound } from 'next/navigation';

export function VisitCalendar({order,query}) {
  const visit=db().prepare('SELECT * FROM appointments WHERE order_id=?').get(order.id);
  const payment=db().prepare('SELECT status FROM payments WHERE order_id=?').get(order.id);
  if (!['Paid','Pending review','Confirmed'].includes(order.status) || !['Paid','Pending','Open'].includes(payment?.status)) return null;
  if (visit && !['Expired','Cancelled'].includes(visitStatus(visit))) return <div id="appointment" className="visitPanel"><strong>{visit.status==='Confirmed'?'Appointment confirmed':'Time held pending payment'}</strong><p>{visitTime(visit.start)} · 50 minutes</p>{visit.status!=='Confirmed'&&<p>Payment must be confirmed by {visitTime(visit.expires)}. Wait for confirmation before traveling.</p>}</div>;
  const date=typeof query.date==='string'?query.date:'';
  const times=slots(date);
  return <section className="visitPanel" id="appointment">
    <h2>Schedule a warehouse visit</h2>
    <p>Choose a weekday at least 45 hours ahead. Visits last 50 minutes. All times are Pacific.</p>
    {payment.status!=='Paid'&&<p>We hold your time for two hours while we wait for payment. Please wait for confirmation before traveling.</p>}
    {query.issue==='slot'&&<p role="alert">That time is no longer available. Choose another date or time.</p>}
    <form method="get" action="#appointment"><label>Visit date <input type="date" name="date" defaultValue={date} required/></label><button className="jax-btn">Show times</button></form>
    {date&&(times.length?<form action={chooseSlot}>
      <input type="hidden" name="id" value={order.id}/><input type="hidden" name="date" value={date}/>
      <fieldset><legend>Choose a time for {date}</legend>{times.map(t=><label key={t.value}><input type="radio" required name="time" value={t.value}/>{t.label}</label>)}</fieldset>
      <button className="jax-btn">{payment.status==='Paid'?'Confirm appointment':'Request appointment'}</button>
    </form>:<p>No openings on this date. Try a later weekday.</p>)}
  </section>;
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
    && ['Pending', 'Open'].includes(payment.status) && paymentsEnabled() && (!visit || ['Expired','Awaiting payment','Cancelled'].includes(appointment));
  const offer = context?.offer && JSON.parse(context.offer);
  return <>
    {customer.shippingCents>0&&<p>Standard U.S. shipping · {money(customer.shippingCents)}</p>}
    {customer.paymentPreference&&<p>Payment preference · {customer.paymentPreference}. {buyer&&payment?.status==='Pending'&&<a href="/contact-us"><u>Contact support for payment instructions</u></a>}</p>}
    {context?.discount > 0 && <p>Coupon {context.coupon} −{money(context.discount)}</p>}
    {offer && <p>Buyer offer for review{offer.value ? ' · ' + money(offer.value) : ''}{offer.message ? ' · ' + offer.message : ''}</p>}
    {visit && (!buyer || appointment==='Expired') && <p>Warehouse visit: {visitTime(visit.start)} · {appointment}. {appointment === 'Awaiting payment' && 'The slot is held until ' + visitTime(visit.expires) + '.'}</p>}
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
        <Picker name="kind" label="Type" value={entry?.kind||'PERCENTAGE'} options={[['PERCENTAGE','Percentage'],['FIXED_AMOUNT','Fixed USD amount']]}/>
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

export function AppointmentsAdmin({query}) {
  const visits = db().prepare("SELECT a.*,o.customer,p.title FROM appointments a JOIN orders o ON o.id=a.order_id JOIN products p ON p.id=a.product_id ORDER BY a.start").all();
  const date=typeof query.date==='string'?query.date:'';
  const times=slots(date);
  return <><h1>Warehouse appointments</h1><p>Pacific time · Changes notify the buyer by email.</p>
    {query.saved&&<p role="status">Appointment updated. Notification queued.</p>}
    {query.issue&&<p role="alert">The appointment changed or that time is unavailable. Choose another time.</p>}
    {visits.length===0&&<p>No appointments yet.</p>}
    {visits.map(v=>{
      const status=visitStatus(v), customer=JSON.parse(v.customer), id=v.order_id;
      const active=['Awaiting payment','Confirmed'].includes(status)&&Date.parse(v.start)>Date.now();
      return <article className="visitEntry" key={id}>
        <strong>{visitTime(v.start)} · {status}</strong>
        <p>{customer.name} · {customer.phone}</p>
        <a href={'/admin/orders/'+id}>View order {id.slice(0,12).toUpperCase()} · {v.title}</a>
        {active&&<details open={query.id===id}><summary>Manage visit</summary>
          <form className="controls" method="get"><input type="hidden" name="id" value={id}/><label>New date <input name="date" type="date" required defaultValue={query.id===id?date:''}/></label><button>Show times</button></form>
          {query.id===id&&date&&(times.length?<form className="form" action={manageVisit}>
            <input type="hidden" name="id" value={id}/><input type="hidden" name="previous" value={v.start}/><input type="hidden" name="date" value={date}/>
            <Picker name="time" label={'Available times · '+date} options={times.map(t=>[t.value,t.label])} value={times[0].value}/>
            <button>Reschedule and notify</button></form>:<p>No openings on that date.</p>)}
          <form className="controls" action={manageVisit}><input type="hidden" name="id" value={id}/><input type="hidden" name="previous" value={v.start}/>
            <label><input type="checkbox" required name="cancel" value="yes"/> Cancel this visit only</label><button>Cancel visit and notify</button></form>
        </details>}
      </article>
    })}
  </>;
}
