import {Picker} from './shop-controls';
import { db, money } from '../lib/db.mjs';
import VisitPicker from './visit-picker';
import { availability, slots, visitStatus, visitTime } from '../lib/appointments.mjs';
import { manageVisit, chooseCoupon, chooseOffer, clearVisit, deleteCoupon, saveCoupon, startPayment } from './commerce-actions';
import { paymentsEnabled } from '../lib/paymegate.mjs';
import { notFound } from 'next/navigation';

export function VisitCalendar({order,query}) {
  const visit=db().prepare('SELECT * FROM appointments WHERE order_id=?').get(order.id);
  const payment=db().prepare('SELECT status,provider FROM payments WHERE order_id=?').get(order.id);
  if (!['Paid','Deposit paid','Pending review','Confirmed'].includes(order.status) || !['Paid','Pending','Open'].includes(payment?.status)) return null;
  const customer=JSON.parse(order.customer);
  const pickup=db().prepare("SELECT 1 FROM order_options WHERE order_id=? AND delivery='warehouse_pickup'").get(order.id);
  if (visit && !['Expired','Cancelled'].includes(visitStatus(visit))) return <div id="appointment" className="visitPanel">
    <img src="/brand/visit-calendar.png" alt="" width="56" height="56"/>
    <strong>{visit.status==='Confirmed'?'Appointment confirmed':'Time held pending payment'}</strong>
    <p>{visitTime(visit.start)} · 50 minutes</p>
    {visit.status!=='Confirmed'&&<p>Payment must be confirmed by {visitTime(visit.expires)}. Wait for confirmation before traveling.</p>}
    {customer.paymentPreference==='Cash at warehouse'&&payment.status==='Pending'&&<a href="/contact-us">Contact sales about your existing request →</a>}
  </div>;
  if(payment.status!=='Paid'&&(pickup||customer.paymentPreference==='Cash at warehouse'))return <div id="appointment" className="visitPanel"><strong>{customer.pickupDeposit?'Reserve your pickup':'Payment required'}</strong><p>{customer.pickupDeposit?'Once we verify your 50% deposit, we’ll reserve the merchandise and unlock the calendar.':'Contact sales to verify payment before booking.'} Wait for a confirmed time before traveling.</p></div>;
  return <VisitPicker id={order.id} paid={payment.status==='Paid'} days={availability()} issue={query.issue==='slot'}/>;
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
  const order = db().prepare('SELECT status, customer,total FROM orders WHERE id = ?').get(id);
  const customer=JSON.parse(order?.customer||'{}');
  const settled=db().prepare('SELECT * FROM pickup_balances WHERE order_id=?').get(id);
  const split=payment&&payment.amount<order.total;
  const appointment = visit && visitStatus(visit);
  const canPay = buyer && order?.status === 'Pending review' && payment?.provider === 'PAYMEGATE'
    && ['Pending', 'Open'].includes(payment.status) && paymentsEnabled() && (!visit || ['Expired','Awaiting payment','Cancelled'].includes(appointment));
  const offer = context?.offer && JSON.parse(context.offer);
  return <>
    {!buyer&&customer.shippingCents>0&&<p>Standard U.S. shipping · {money(customer.shippingCents)}</p>}
    {buyer&&payment&&<div className="paymentInfo">
      <div><span>{customer.paymentPreference||(payment.provider==='PAYMEGATE'?'PayMeGate':'Payment')}</span><strong>{split?"Deposit · ":""}{payment.status} · {money(payment.amount)}</strong></div>
      {customer.paymentPreference!=='Cash at warehouse'&&customer.paymentPreference&&payment.status==='Pending'&&<a href="/contact-us">Get payment instructions →</a>}
    </div>}
    {order.status==='Payment review required'&&<p role="alert">Payment requires manual review. Contact sales before traveling or making another payment.</p>}
    {split&&order.status!=='Payment review required'&&order.status!=='Cancelled'&&<p>{settled?'Balance received':'Balance at pickup'} · {money(order.total-payment.amount)}{settled?' · Paid in full':''}</p>}
    {!buyer&&customer.paymentPreference&&<p>Payment preference · {customer.paymentPreference}</p>}
    {!buyer&&context?.discount > 0 && <p>Coupon {context.coupon} −{money(context.discount)}</p>}
    {offer && <p>Buyer offer for review{offer.value ? ' · ' + money(offer.value) : ''}{offer.message ? ' · ' + offer.message : ''}</p>}
    {visit && (!buyer || appointment==='Expired') && <p>Warehouse visit: {visitTime(visit.start)} · {appointment}. {appointment === 'Awaiting payment' && 'The slot is held until ' + visitTime(visit.expires) + '.'}</p>}
    {!buyer && payment && <p>Payment: {payment.status} · {money(payment.amount)}{payment.provider === 'PAYMEGATE' && ' via PayMeGate'}{!buyer && payment.remote_id && ' · Provider order ' + payment.remote_id}</p>}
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
  const visits = db().prepare("SELECT a.*,o.customer,p.title,o.status AS paymentStatus FROM appointments a LEFT JOIN payments pay ON pay.order_id=a.order_id JOIN orders o ON o.id=a.order_id JOIN products p ON p.id=a.product_id ORDER BY a.start").all();
  const date=typeof query.date==='string'?query.date:'';
  const times=slots(date);
  const upcoming=v=>!['Expired','Cancelled'].includes(visitStatus(v))&&Date.parse(v.start)>Date.now();
  const q=String(query.q||'').trim().toLowerCase();
  const list=visits.filter(v=>(query.state==='upcoming'?upcoming(v):query.state==='history'?!upcoming(v):true)&&
    [v.order_id,v.customer,v.title,visitStatus(v)].join(' ').toLowerCase().includes(q))
    .sort((a,b)=>Number(upcoming(b))-Number(upcoming(a))||(upcoming(a)?1:-1)*a.start.localeCompare(b.start));
  return <><h1>Warehouse appointments</h1><p>Pacific time · Changes notify the buyer by email.</p>
    {query.saved&&<p role="status">Appointment updated. Notification queued.</p>}
    {query.issue&&<p role="alert">The appointment changed or that time is unavailable. Choose another time.</p>}
    <div className="inboxTools">
      {['','upcoming','history'].map(state=><a key={state} aria-current={(query.state||'')===state?'page':undefined} href={'/admin/appointments?'+new URLSearchParams({state,q})}>{state||'All'}</a>)}
      <form action="/admin/appointments"><input name="state" type="hidden" value={query.state||''}/><input type="search" name="q" aria-label="Search appointments" placeholder="Search appointments" defaultValue={q}/><button aria-label="Search appointments">→</button></form>
    </div>
    {!list.length&&<p>No appointments to show.</p>}
    {list.map(v=>{
      const status=visitStatus(v), customer=JSON.parse(v.customer), id=v.order_id;
      const active=['Awaiting payment','Confirmed','Cash requested'].includes(status)&&Date.parse(v.start)>Date.now();
      return <article className="visitEntry workCard" key={id}>
        <header><span className="monogram">{new Date(v.start).toLocaleDateString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric'})}</span>
          <div><strong>{visitTime(v.start)}</strong><small>{customer.name} · {customer.phone}</small></div>
          <span className="workState" data-muted={!active}>{status}</span></header>
        <div className="workBody">{customer.paymentPreference||'Payment'} · {money(v.amount)} · {v.paymentStatus} {['Awaiting payment','Cash requested'].includes(status)&&<> · Hold expires {visitTime(v.expires)}</>}</div>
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
