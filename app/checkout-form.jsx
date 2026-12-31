'use client';

import {useState} from 'react';
import {useFormStatus} from 'react-dom';
import {UserRound,Building2,Mail,Phone,Globe,MapPin,Map,House,MessageSquare,LockKeyhole} from 'lucide-react';
import {placeOrder} from './actions';
import {canShip} from '../lib/destinations.mjs';
import {manualMethods} from '../lib/manual-methods.mjs';
import {Picker} from './shop-controls';

const methods=[
 ['freight_review','Standard Freight','Standard U.S. shipping is $85 per pallet. Free on merchandise subtotals of $4,900 or more before coupons.'],
 ['warehouse_pickup','Warehouse Pickup','Choose a time after placing your order. Wait for confirmation before traveling.'],
 ['export_coordination','Export Coordination','Our team coordinates with your freight forwarder. Export costs are reviewed separately.']
];

const paymentLogos={
 APPLE_CASH:'apple-cash', CHIME:'chime', VENMO:'venmo',
 BANK_TRANSFER:'bank-transfer', REVOLUT:'revolut'
};

function Choices({name,label,options,value,choose,disableFreight=false}){
 return <div className="choiceRows" role="radiogroup" aria-label={label}>
  {options.map(([key,title,description])=><label key={key}>
   <input type="radio" disabled={disableFreight&&key==='freight_review'} name={name} value={key} checked={value===key} onChange={()=>choose(key)} required/>
   <span className="choiceText"><strong>{title}</strong>
    {name==='payment' && paymentLogos[key] && <img className={'methodLogo '+paymentLogos[key]} src={'/payments/'+paymentLogos[key]+'.png'} alt="" />}
    <small>{description||'Contact support after placing your order for '+title+' payment instructions.'}</small></span>
  </label>)}
 </div>
}

import Field from './field';
function SubmitOrder({blocked}){
  const {pending}=useFormStatus();
  return <button type="submit" className="jax-btn" disabled={pending||blocked}><LockKeyhole size={18}/>{pending?'Submitting…':'Submit order'}</button>
}

export default function CheckoutForm({regions,hosted,offer,visitDue,total,baseTotal,shipping,subtotal,savings,coupon,children}){
  const [delivery,setDelivery]=useState('freight_review');
  const [inspection,setInspection]=useState(false);
  const pickup=delivery==='warehouse_pickup';
  const exporting=delivery==='export_coordination';
  const [same,setSame]=useState(true);
  const [country,setCountry]=useState('US');
  const blocked=!pickup&&!canShip(country);
  const countryName=regions.find(([code])=>code===country)?.[1];
  function changeCountry(code){
    setCountry(code);
    if(!pickup)setDelivery(code==='US'?'freight_review':'export_coordination');
  }
  function changeDelivery(key){

    setDelivery(key);
  }
  const [bill,setBill]=useState('US');
  const [fields,setFields]=useState({});
  const [choice,setChoice]=useState('');
  const payments=manualMethods(country,same?country:bill,pickup);
  if(hosted&&!exporting)payments.push(['PAYMEGATE','PayMeGate','Continue to the hosted payment page after submitting your order.']);
  const payment=payments.find(([key])=>key===choice)||payments[0];
  const location=(prefix,code)=>[...prefix.map(key=>fields[key]),code].filter(Boolean).join(', ');
  const shippingAddress=pickup?country:location(['address','city','state','postalCode'],country);
  const billAddress=same?shippingAddress:location(['billingAddress','billingCity','billingState','billingPostal'],bill);
  return <form action={placeOrder} className="purchaseGrid" onInput={event=>{
    const {name,value}=event.target;
    if(name)setFields(current=>({...current,[name]:value}));
  }}>
    <div className="purchaseFields">
      <section>
        <h2>Contact information</h2>
        <p><b>*</b> Required fields</p>
        <div className="fieldPairs">
          <Field icon={UserRound} label="Full name" name="name" autoComplete="name" placeholder="Your full name" required/>
          <Field icon={Building2} label="Company" name="company" autoComplete="organization" placeholder="Company name"/>
          <Field icon={Mail} label="Email address" type="email" name="email" autoComplete="email" placeholder="you@company.com" required/>
          <Field icon={Phone} label="Phone" type="tel" name="phone" autoComplete="tel" placeholder="Include country code"/>
        </div>
      </section>
      <section>
        <h2>Delivery method</h2>
        <div className="fieldPairs">
          <Choices label="Delivery method" name="delivery" options={methods} value={delivery} choose={changeDelivery} disableFreight={country!=='US'}/>
          {pickup&&payment[0]!=='CASH'&&visitDue&&<label className="wideField termsCheck"><input type="checkbox" name="inspection" value="yes" checked={inspection} onChange={e=>setInspection(e.target.checked)}/><span>Inspect before pickup. Pay {visitDue} toward your order and schedule your visit after placing the order.</span></label>}
          <div className="wideField" id="destination">
            <Picker onChange={changeCountry} name="country" label={pickup?'Contact country':'Country'} value={country} icon={<Globe size={19}/>} options={regions} required/>
            {blocked?<p className="destinationWarning" role="alert">We don’t ship to {countryName} at this time. Choose another destination or <a href="/contact-us" target="_blank" rel="noopener">contact our team</a> for help.</p>:
            !pickup&&<p role="status">{country==='US'?'We ship within the United States, to Australia, Switzerland and other European countries.':'We ship to '+countryName+' through Export Coordination. Freight costs are reviewed separately.'}</p>}
          </div>
          <div hidden={pickup} className="wideField"><div className="fieldPairs">
            <Field icon={House} label="Street address" name="address" autoComplete="street-address" placeholder="Street and building number" wide required={!pickup} disabled={pickup}/>
            <Field icon={Building2} label="City" name="city" autoComplete="address-level2" placeholder="City or town" required={!pickup} disabled={pickup}/>
            <Field icon={Map} label="State or province" name="state" autoComplete="address-level1" placeholder="State or region" required={!pickup} disabled={pickup}/>
            <Field wide icon={MapPin} label="Postal code" name="postalCode" autoComplete="postal-code" placeholder="ZIP or postal code" required={!pickup} disabled={pickup}/>
          </div></div>
          <label className="wideField">Delivery notes<span className="fieldBox"><MessageSquare size={19}/><textarea name="notes" placeholder="Add any special instructions" maxLength={1600}/></span></label>
        </div>
      </section>
      <section>
        <h2>Payment method</h2>
        <Choices name="payment" label="Payment method" options={payments} value={payment[0]} choose={setChoice}/>
        <p>Payment options depend on your shipping and billing countries.</p>
        {offer&&<p>Your offer will be sent to our team for review.</p>}
        <label className="sameBill"><input type="checkbox" checked={same} onChange={e=>setSame(e.target.checked)}/>{pickup?'Use my contact details for billing':'Billing address is the same as shipping address'}</label>
        <input name="billingMode" type="hidden" value={same?'same':'separate'}/>
        <div hidden={same}><h3>Billing details</h3>
        <fieldset className="fieldPairs billFields" disabled={same}>
          <Field icon={UserRound} label="Billing name" name="billingName" autoComplete="billing name" placeholder="Full name" required/>
          <Field icon={Building2} label="Company" name="billingCompany" autoComplete="billing organization" placeholder="Company name"/>
          <Field icon={Mail} label="Billing email" type="email" name="billingEmail" autoComplete="billing email" placeholder="Email address" required/>
          <Field icon={Phone} label="Billing phone" type="tel" name="billingPhone" autoComplete="billing tel" placeholder="Include country code" required/>
          <Field icon={House} label="Street address" name="billingAddress" autoComplete="billing street-address" wide required/>
          <Field icon={Building2} label="City" name="billingCity" autoComplete="billing address-level2" required/>
          <Field icon={Map} label="State or province" name="billingState" autoComplete="billing address-level1" required/>
          <Field icon={MapPin} label="Postal code" name="billingPostal" autoComplete="billing postal-code" required/>
          <Picker name="billingCountry" label="Billing country" options={regions} value="US" onChange={setBill} icon={<Globe size={19}/>} required/>
        </fieldset></div>
      </section>
      <section><h2>Review &amp; Pay</h2>
       <div className="reviewFacts">
        {[
          ['Customer',fields.name,fields.email],
          ['Shipping',methods.find(([key])=>key===delivery)[1],shippingAddress],
          ['Payment',payment[1],payment[0]==='CASH'?payment[2]:payment[0]==='PAYMEGATE'?'Continue to PayMeGate after submitting.':'Contact support for instructions after ordering.'],
          ['Billing',same?fields.name:fields.billingName,billAddress]
        ].map(([label,title,detail])=><div key={label}><small>{label}</small><strong>{title||'Not provided'}</strong>{detail||'Not provided'}</div>)}
       </div>
      </section>
    </div>
    <aside className="purchaseReview">
      <div className="reviewHeading"><h2>Order summary</h2><a href="/cart">Edit cart</a></div>
      {children}
      <dl>
        {savings&&<div><dt>Holiday savings included</dt><dd>{savings}</dd></div>}
        <div><dt>Subtotal</dt><dd>{subtotal}</dd></div>
        <div><dt>{pickup?'Warehouse pickup':exporting?'Export shipping':'Standard U.S. shipping'}</dt><dd>{blocked?'Unavailable':exporting?'For review':pickup?'Free':shipping}</dd></div>
        {coupon&&<div><dt>Coupon · {coupon.code}</dt><dd>−{coupon.saved}</dd></div>}
        <div className="purchaseTotal"><dt>Total</dt><dd>{pickup||exporting?baseTotal:total}</dd></div>
        {pickup&&payment[0]!=='CASH'&&inspection&&visitDue&&<div><dt>Due for inspection</dt><dd>{visitDue}</dd></div>}
      </dl>
      <label className="termsCheck"><input type="checkbox" name="terms" value="yes" required/><span>I accept the <a href="/return-refund" target="_blank" rel="noopener">returns and refund policy</a>. <b>*</b></span></label>
      {blocked&&<p role="alert">Shipping unavailable. <a href="#destination">Change country</a> to continue.</p>}
      <SubmitOrder blocked={blocked}/>
    </aside>
  </form>
}








