import {call, phone, whatsapp, street, city, map} from '../lib/business.mjs';
import {MapPin,ArrowRight,Building2,CheckCircle2,Mail,MessageSquare,Phone,Tag,UserRound,MessagesSquare,Truck,PackageCheck,CircleHelp} from 'lucide-react';
import {product} from '../lib/db.mjs';
import {inquiry} from './actions';
import Field from './field';
import {Picker} from './shop-controls';
import SendMessage from './send-message';
import './checkout.css';
import './contact.css';

const topics=['General inquiry','Pallets and truckloads','Existing order','Payment instructions','Shipping and exports','Warehouse visits','Returns and refunds','Selling inventory'];
const links=[[Truck,'Shipping & pickup','/shipping'],[PackageCheck,'Returns & refunds','/return-refund'],[CircleHelp,'Buying FAQs','/faq']];

export default function Inquiry({query}){
  const lot=typeof query.lot==='string'?product(query.lot):null;
  return <main className="jax-shell purchase reach">
    <p className="kicker">Sales &amp; support</p>
    <h1>Contact us<i>.</i></h1>
    <div className="reachGrid">
      <section id="message" className="purchaseFields">
        {query.sent==='1'?<div role="status" className="sentMessage">
          <CheckCircle2 size={38}/><h2>Message received</h2><p>Thank you for contacting our team. We’ll reply to the email address you provided.</p>
          <a className="jax-btn" href="/products">Browse inventory <ArrowRight size={17}/></a>
          <a href="/contact-us">Send another message</a>
        </div>:<>
          <h2>Send a message</h2>
          <p>Ask about a lot, arrange a warehouse visit or get help with an order.</p>
          <p><b>*</b> Required fields</p>
          {query.issue&&<p role="alert">Please check your name, email address and message.</p>}
          <form action={inquiry} className="fieldPairs">
            <Field icon={UserRound} label="Full name" name="name" autoComplete="name" placeholder="Your full name" pattern=".*\S.*" maxLength={200} required/>
            <Field icon={Building2} label="Company" name="company" autoComplete="organization" placeholder="Company name" maxLength={200}/>
            <Field icon={Mail} label="Email address" name="email" type="email" autoComplete="email" placeholder="you@company.com" maxLength={254} required/>
            <Field icon={Phone} label="Phone" name="phone" type="tel" autoComplete="tel" placeholder="Include country code" maxLength={40}/>
            <div className="wideField"><Picker name="topic" label="How can we help?" icon={<MessagesSquare size={19}/>} value={topics[lot?1:0]} options={topics.map(t=>[t,t])}/></div>
            <Field wide icon={Tag} label="Product or order number" name="reference" placeholder="Lot name or order reference, if available" maxLength={200} defaultValue={lot?.title||''}/>
            <label className="wideField"><span>Message <b>*</b></span><span className="fieldBox"><MessageSquare size={19}/><textarea required name="message" maxLength={4000} placeholder="Tell us what you need help with…"/></span></label>
            <SendMessage/>
          </form>
        </>}
      </section>
      <aside>
        <div className="directContact">
          <img className="contactPhoto" src="/uploads/sync/3e54efeba554e35a97a2be4a27de2735636bf323b0f9999f06d042dd534dbc21.webp" alt="Pallets in the warehouse"/>
          <div>
            <h2>Contact our team</h2>
            <a href="mailto:sales@outletwholesaledistrubutors.com"><Mail size={20}/><span>Email sales<strong>sales@outletwholesaledistrubutors.com</strong></span></a>
            <a href={call}><Phone size={20}/><span>Call sales<strong>{phone}</strong></span><ArrowRight size={18}/></a>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer"><img width="22" height="24" src="/brand/whatsapp.svg" alt=""/><span>Chat on WhatsApp<strong>{phone}</strong></span><ArrowRight size={18}/></a>
            <a href={map} target="_blank" rel="noopener noreferrer"><MapPin size={20}/><span>By confirmed appointment only<strong>{street}<br/>{city}</strong></span><ArrowRight size={18}/></a>
          </div>
        </div>
        <nav aria-label="Customer resources">
          <h2>Quick answers</h2>
          {links.map(([Icon,title,url])=><a href={url} key={url}><Icon size={19}/>{title}<ArrowRight size={17}/></a>)}
        </nav>
      </aside>
    </div>
  </main>
}
