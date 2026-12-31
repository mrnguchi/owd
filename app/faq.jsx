'use client';

import {useState, useRef} from 'react';
import {ShoppingBag, Truck, CalendarDays, RotateCcw, Search, Plus, X, ArrowRight, MessagesSquare} from 'lucide-react';
import './faq.css';

function topics(threshold,percent) {
  return [
    ['orders', 'Orders & payments', ShoppingBag, [
      ['How do I buy a pallet or truckload?', 'Choose a lot, review its condition and quantity, then select Add to cart. At checkout, enter your delivery details and choose a payment method. Your order stays pending until we confirm full payment.', '/products', 'Browse inventory'],
      ['How do I know what’s in a lot?', 'Look for the lot size, condition and buying notes on the product page. A manifest lists the contents when one is available. For unmanifested lots, individual items and quantities may be unknown before purchase.', '/blog', 'Explore buyer guides'],
      ['What does “Ask sales to confirm” mean?', 'We need to verify availability before you order. Send us the product link and the quantity you want so we can check the current stock.', '/contact-us', 'Check availability'],
      ['How do I use a coupon?', 'Enter your coupon code in the cart and select Apply. Check the discount and updated total before continuing to checkout.'],
      ['How do I pay for my order?', 'Choose from the payment methods shown at checkout. If you select a manual method, contact sales with your order number for payment instructions.', '/contact-us', 'Contact sales']
    ]],
    ['visits', 'Warehouse visits', CalendarDays, [
      ['Can I visit the warehouse before buying?', 'Visits require an order and a confirmed appointment. We cannot accommodate walk-ins. Wait for confirmation before making travel plans.'],
      ['How do I schedule a warehouse visit?', 'Place your order first. On the confirmation page, open the calendar, choose an available weekday and pick a time. Submit your appointment request. You can also select View orders on the homepage in the same browser. If you switched devices, contact sales with your order reference. Visits last 50 minutes and require at least 45 hours’ notice. All times are Pacific.'],
      ['Can I pay cash at the warehouse?', 'Choose Warehouse Pickup and Cash at warehouse, then request a time after ordering. If you have an unpaid manual payment hold, use Prefer to pay cash on your order page before sending payment. Staff have up to 24 hours to approve your request. Wait for confirmation and bring the full order total.'],
      ['How much do I need to pay before a visit?', 'Standard orders require full payment. For eligible inspections, select Warehouse Pickup and Inspect before pickup at checkout. Orders below '+threshold+' require full payment. For orders of '+threshold+' or more, pay at least '+percent+'% before the visit. This payment counts toward your order total.'],
      ['Is my appointment confirmed when I select a time?', 'Paid orders receive confirmation when you book. Cash visits require staff approval. For other unpaid orders, we hold your time for two hours while awaiting payment. If the hold expires, choose another time. You can travel to the warehouse once you receive confirmation from our team.']
    ]],
    ['delivery', 'Shipping & pickup', Truck, [
      ['How much does U.S. shipping cost?', 'Standard U.S. freight costs $85 per pallet. Shipping is free when your merchandise subtotal reaches $4,900 before coupons.', '/shipping', 'Shipping details'],
      ['Can I pick up my order?', 'Select Warehouse Pickup at checkout. Our team will confirm the pickup appointment and receiving arrangements with you. Please wait for that confirmation before sending a driver.'],
      ['Do you ship internationally?', 'Select your destination country at checkout to check availability. For export orders, our team coordinates with your freight forwarder and confirms freight costs and documentation separately.', '/contact-us', 'Discuss an export order']
    ]],
    ['returns', 'Returns & refunds', RotateCcw, [
      ['How long do I have to request a return?', 'Contact us within 15 days of pickup or delivery. Include your order number, contact details, photos or video and any freight paperwork. Wait for written approval before sending anything back.', '/return-refund', 'Read the returns policy'],
      ['What if my delivery arrives damaged or incomplete?', 'Photograph the shipment, labels and affected items. Keep the original packaging, contents and delivery paperwork, then send the details to our team with your order number.', '/contact-us', 'Report an order issue'],
      ['How can I check on a refund?', 'Send us your order number and any return approval you received. Our team can look up your request and explain the next step.', '/contact-us', 'Check refund status']
    ]]
  ];
}

const normalize = value => value.toLowerCase().replace(/[’'$,]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
export default function FAQ({threshold,percent}) {
  const [query,setQuery]=useState('');
  const input=useRef(null);
  const words=normalize(query).split(' ');
  const groups=topics(threshold,percent).map(([id,label,Icon,rows])=>[
    id,label,Icon,rows.filter(([q,a])=>words.every(word=>normalize(label+' '+q+' '+a).includes(word)))
  ]).filter(group=>group[3].length);
  const count=groups.reduce((total,g)=>total+g[3].length,0);
  function clear(){setQuery('');input.current.focus()}
  return <main className="owdFaq">
    <div className="faqHero"><div className="jax-shell">
      <div><span className="faqTag">Buyer support</span>
      <h1>How can we help<span>?</span></h1>
      <div className="faqSearch"><Search size={21}/><input ref={input} aria-label="Search frequently asked questions" placeholder="Search orders, shipping, returns…" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Escape')clear()}}/>
      {query&&<button onClick={clear} aria-label="Clear search"><X size={20}/></button>}</div></div>
      <svg className="faqArt" viewBox="0 0 350 190" fill="none" aria-hidden="true">
        <circle cx="185" cy="105" r="82" fill="#ffe2d2"/>
        <path d="M24 165H326" stroke="#c4c4c4" strokeWidth="2"/>
        <g stroke="#303032" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
          <path d="M81 80L151 57L219 80V145L151 168L81 145Z" fill="white"/>
          <path d="M151 103L219 80V145L151 168Z" fill="#e5e5e5"/>
          <path d="M81 80L151 103V168M151 103L219 80"/>
          <path d="M109 89L177 66L194 72L126 95V116L109 110Z" stroke="none" fill="#ff5916"/>
          <path d="M94 127L118 135M94 135L107 139"/>
          <path d="M181 20H260Q276 20 276 36V78Q276 94 260 94H228L206 113V94H181Q165 94 165 78V36Q165 20 181 20Z" fill="#ff5916" stroke="#ff5916"/>
          <path d="M209 47C210 32 234 32 233 47C232 56 220 54 220 64M220 76V77" stroke="white" strokeWidth="6"/>
          <path d="M62 46L52 36M49 61L35 60M294 99L305 94M291 113L301 120" stroke="#ff5916"/>
        </g>
      </svg>
    </div></div>
    <div className="jax-shell faqBody">
      <aside>{count>0 && <nav aria-label="FAQ topics"><strong>Browse topics</strong>
        {groups.map(([id,label,Icon])=><a key={id} href={'#'+id}><Icon size={19}/>{label}</a>)}</nav>}
        <a className="faqContact" href="/contact-us"><MessagesSquare size={22}/>Contact sales <ArrowRight size={18}/></a>
      </aside>
      <div className="faqAnswers">
        <div role="status">{query && (count===0?'No matching questions':count+' matching question'+(count===1?'':'s'))}</div>
        {!count&&<p>Try a shorter search or <button onClick={clear}>show all questions</button>.</p>}
        {groups.map(([id,label,Icon,rows])=><section key={id} id={id}><h2>{label}</h2>
          {rows.map(([q,a,url,link])=><details key={q} open={id==='visits' && q.startsWith('How do I schedule')}><summary>{q}<Plus size={20}/></summary>
            <div><p>{a}</p>{url&&<a href={url}>{link} <ArrowRight size={16}/></a>}</div>
          </details>)}
        </section>)}
      </div>
    </div>
  </main>
}
