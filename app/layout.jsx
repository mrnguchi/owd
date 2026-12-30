import { AnalyticsSettings } from './analytics';
import { origin, indexable } from '../lib/seo.mjs';
import '@fontsource/poppins/latin-600.css';
import './site.css';

export const metadata = {
  title: { default: 'Outlet Wholesale Distributors', template: '%s | Outlet Wholesale Distributors' },
  description: 'Browse wholesale pallets, truckloads and closeout inventory.',
  metadataBase: new URL(origin),
  icons:{icon:[{url:'/brand/owd-holiday.svg',type:'image/svg+xml'},{url:'/brand/owd-holiday-32.png',sizes:'32x32',type:'image/png'}],apple:'/brand/owd-holiday-180.png'},
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
  robots: { index:indexable, follow:indexable, ...(indexable?{'max-image-preview':'large'}:{}) },
};

import './vernep.css';
import './market.css';
import './guides.css';
import {call, phone, whatsapp} from '../lib/business.mjs';
import {ArrowRight,ArrowUp,Mail,Phone} from 'lucide-react';
import { cookies } from 'next/headers';
import { LotSearch, SearchButton } from './search';
import { Cart } from './commerce';
import CartDrawer from './cart-drawer';
import { cartItems, products, money } from '../lib/db.mjs';
import { categories } from '../lib/content.mjs';
import { Departments } from './shop-controls';

export default async function Layout({ children }) {
  const id = (await cookies()).get('outlet_cart')?.value;
  const count = cartItems(id).reduce((sum, line) => sum + line.quantity, 0);
  const inventory = products();
  const available = new Set(inventory.flatMap(item => item.categories));
  const results = inventory.map(item => {
    const category = categories.find(entry => entry.slug === item.categories[0])?.name || 'Wholesale';
    return {
      name: item.title, slug: item.slug, image: item.images[0], category, price: money(item.price),
      key: [item.title, category, item.shortDescription, ...item.categories].join(' ').toLowerCase(),
    };
  }).sort((a,b) => a.name.localeCompare(b.name));
  const entries = categories.filter(category => available.has(category.slug)).map(category => [category.slug, category.name]);
  return <html lang="en" data-scroll-behavior="smooth"><body className="storefront">
    <aside className="shopNotice" aria-label="Shipping offer">
      <strong>Free U.S. shipping on $4,900+</strong>
      <span>Explore wholesale pallets and truckloads for your store.</span>
      <a href="/products">Shop inventory</a>
    </aside>
    <header className="shopHead"><div className="jax-shell">
      <a className="holidayLogo" href="/"><img width="196" height="74" src="/brand/outlet-logo-transparent.png" alt="Outlet Wholesale Distributors"/></a>
      <nav aria-label="Main navigation"><a href="/products">Inventory</a><a href="/category/liquidation-pallets">Pallets</a><a href="/category/truckload">Truckloads</a><a href="/blog">Guides</a><a href="/about-us">About</a><a href="/contact-us">Contact</a></nav>
      <div className="headActions"><SearchButton/><CartDrawer count={count}><Cart id={id} query={{}} drawer/></CartDrawer>
        <Departments entries={[...entries,['../blog','Guides'],['../about-us','About'],['../contact-us','Contact']]}/>
      </div>
    </div></header>
    <LotSearch items={results}/>    {children}
    <section aria-label="Buyer services" className="serviceBand">
      <div className="jax-shell">
        {[
          ['shipping','Free U.S. shipping on $4,900+','/shipping'],
          ['warehouse','Warehouse visits by appointment','/faq#visits'],
          ['returns','15-day return requests','/return-refund']
        ].map(([icon,label,href])=><a href={href} key={icon}>
          <img src={'/brand/'+icon+'.png'} width="56" height="56" alt=""/>
          <span>{label}<ArrowRight size={20} aria-hidden="true"/></span>
        </a>)}
      </div>
    </section>
    <footer className="endSite"><div className="jax-shell">
      <div className="footerBrand">
        <a className="holidayLogo" href="/"><img src="/brand/outlet-logo-transparent.png" alt="Outlet Wholesale Distributors"/></a>
        <a href="mailto:sales@outletwholesaledistrubutors.com"><Mail size={17}/>sales@outletwholesaledistrubutors.com</a>

      </div>
      <nav aria-label="Shop"><strong>Shop</strong><a href="/products">All inventory</a>
        {['liquidation-pallets','truckload','general-merchandise','clothing','shoes','toys','bedding','sporting-goods','accessories','amazon-returns','tools-hardware','electronics','home-appliances'].filter(slug=>available.has(slug)).map(slug=>
          <a key={slug} href={'/category/'+slug}>{slug==='truckload'?'Truckloads':categories.find(c=>c.slug===slug)?.name||slug}</a>)}
      </nav>
      <nav><strong>Customer care</strong><a href="/shipping">Shipping &amp; pickup</a><a href="/return-refund">Returns &amp; refunds</a><a href="/contact-us">Contact support</a></nav>
      <nav><strong>Company</strong><a href="/about-us">About us</a><a href="/blog">Buyer resources</a><a href="/faq">FAQs</a></nav>
    </div><div className="jax-shell credit"><span>© {new Date().getFullYear()} Outlet Wholesale Distributors</span><AnalyticsSettings/><a href="#">Back to top <ArrowUp size={16}/></a></div></footer>
    <a className="floatingChat floatingCall" href={call} aria-label={'Call sales at '+phone} title={'Call '+phone}><Phone size={25}/></a>
    <a className="floatingChat" href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp" title="Chat on WhatsApp">
      <img src="/brand/whatsapp.svg" alt="" width="35" height="40"/>
    </a>
  </body></html>;
}





















