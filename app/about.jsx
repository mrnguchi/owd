import {ArrowRight, Boxes, MapPin, Phone, Store, Truck} from 'lucide-react';
import {call, phone, street, city, map} from '../lib/business.mjs';
import './about.css';

const options = [
  [Boxes,'Wholesale pallets','Restocking a clothing rack or a shoe display? Compare sizes, styles and condition across lots before you choose.','Shop pallets','/category/liquidation-pallets'],
  [Truck,'Full truckloads','Buying for a larger floor or multiple stores? Ask us about the pallet count, freight and unloading space for a particular load.','Explore truckloads','/category/truckload'],
  [Store,'Mixed merchandise','From electronics to household goods, a mixed lot can help you test a new category. Ask which items are listed and which are a surprise.','Browse inventory','/products']
];

export default function About(){
  return <main className="owdAbout">
    <section className="aboutIntro">
      <div className="jax-shell">
        <div>
          <span className="aboutLabel">About us</span>
          <h1>Outlet Wholesale<br/>Distributors<i>.</i></h1>
          <p>We supply wholesale merchandise to independent stores, online resellers and people buying in bulk. Our home base is Bakersfield, California.</p>
          <a className="jax-btn" href="/products">Shop inventory <ArrowRight size={18}/></a>
        </div>
        <img src="/brand/guide-warehouse-aisle.png" alt="Warehouse aisle lined with pallets of boxed merchandise"/>
      </div>
    </section>
    <section className="jax-shell aboutRange">
      <span className="aboutLabel">What we sell</span>
      <h2>Find the right fit for your shelves</h2>
      <div>{options.map(([Icon,title,text,label,url])=><article key={url}>
        <Icon size={32}/><h3>{title}</h3><p>{text}</p>
        <a href={url}>{label} <ArrowRight size={17}/></a>
      </article>)}</div>
    </section>
    <section className="jax-shell aboutPlace">
      <div>
        <span className="aboutLabel">Bakersfield, California</span>
        <h2>Talk to us before you visit</h2>
        <p>Have a particular lot in mind? Share its name or link so we can check availability and confirm where to meet. Visits and pickups require a confirmed appointment. Please wait for confirmation before traveling.</p>
        <a href="/contact-us">Contact our team <ArrowRight size={18}/></a>
      </div>
      <address>
        <a href={map} target="_blank" rel="noopener noreferrer"><MapPin/><span>{street}<br/>{city}<br/>United States</span></a>
        <a href={call}><Phone/>{phone}</a>
      </address>
    </section>
  </main>
}
