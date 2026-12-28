import {ArrowRight,CalendarDays,ClipboardCheck,PackageCheck,Mail} from 'lucide-react';
import {pages,cleanHtml} from '../lib/content.mjs';
import './returns.css';

const topics=['request','condition','inspection','cancellations','problems','shipping','refunds','support'];
const steps=[
 [CalendarDays,'Request within 15 days','The window starts on pickup or delivery.'],
 [ClipboardCheck,'Include your order details','Send your order number, contact details, photos or video and freight paperwork.'],
 [PackageCheck,'Wait for written approval','Keep the original contents and packaging until you receive instructions.']
];
export default function Returns(){
  const policy=pages['return-refund'];
  const sections=Array.from(policy.matchAll(/<section>\s*<h2>(.*?)<\/h2>([\s\S]*?)<\/section>/g),([,title,body],i)=>({title,body,id:topics[i]}));
  return <main className="returns" id="policy">
    <section className="returnHero"><div className="jax-shell">
      <div><p className="kicker">Customer care</p><h1>Returns &amp; refunds<span>.</span></h1>
      <p>Need to return a lot or report a delivery problem? Contact us before sending anything back.</p>
      <a className="jax-btn" href="mailto:sales@outletwholesaledistrubutors.com?subject=Return%20request">Request a return <ArrowRight size={18}/></a></div>
      <div className="returnWindow"><CalendarDays size={30}/><strong>15 days</strong><span>From pickup or delivery</span></div>
    </div></section>
    <div className="jax-shell">
      <div className="returnSteps">{steps.map(([Icon,title,body])=><div key={title}><Icon/><div><h2>{title}</h2><p>{body}</p></div></div>)}</div>
      <div className="returnContent">
        <nav aria-label="Return policy sections"><strong>On this page</strong>
          {sections.map(({id,title})=><a key={id} href={'#'+id}>{title}<ArrowRight size={15}/></a>)}
        </nav>
        <article>
          <p className="returnDate">{policy.match(/Last updated:[^<]+/)?.[0]}</p>
          {sections.map(({id,title,body})=><section id={id} key={id}>
            <h2>{title}</h2><div dangerouslySetInnerHTML={{__html:cleanHtml(body)}}/>
            {id==='support'&&<a className="jax-btn" href="/contact-us"><Mail size={17}/>Contact support</a>}
          </section>)}
        </article>
      </div>
    </div>
  </main>
}
