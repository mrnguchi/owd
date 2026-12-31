import { featuredOrder } from '../lib/merchandising.mjs';
import { ShopEvent } from './analytics';
import { categoryCopy, absolute, brand, breadcrumbs, jsonLd } from '../lib/seo.mjs';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { articles } from '../lib/editorial.mjs';
import { Featured, SearchButton } from './search';
import { Check, LayoutGrid, List, SlidersHorizontal, Images } from 'lucide-react';
import Pager from './Pager';
import { InventorySlides, DepartmentChecks } from './inventory-controls';
import { ArrowRight, CalendarDays, PackageCheck, ShoppingCart, Truck } from 'lucide-react';
import { Picker, Sort, Gallery, Showcase } from './shop-controls';
import CartPrompt from './cart-prompt';
export { default as Inquiry } from './contact';
import { db, money, products } from '../lib/db.mjs';
import { categories, cleanHtml, plainText } from '../lib/content.mjs';

import { visitMinimum, visitThreshold, visitPercent } from '../lib/appointments.mjs';
export function RichText({ html }) {
  return <div className="prose" dangerouslySetInnerHTML={{ __html: cleanHtml(html) }} />;
}

export function AddToCart({ item, quantity = false }) {
  if (item.inquiryOnly && !item.inventory) return <a className="jax-btn stockInquiry" href={'/contact-us?lot='+encodeURIComponent(item.slug)}>{item.price?'Check stock':'Get quote'} <ArrowRight size={16}/></a>;
  if (!item.inventory) return <p>Unavailable</p>;
  return <CartPrompt price={item.price} product={item.id} title={item.title} max={quantity ? Math.min(item.inventory,99) : null}
    threshold={'$'+visitThreshold/100} percent={visitPercent} eligible={item.inventory >= visitMinimum}/>;
}

function ProductCard({ item }) {
  const href = '/products/' + encodeURIComponent(item.slug);
  return <article className="jax-product-card">
    <a className="jax-card-media" href={href}>{item.regularPrice&&<span className="giftRibbon">Holiday · 15% off</span>}<small><Images size={15}/> {item.images.length}</small><Image src={item.images[0]} alt={item.title} width={480} height={360} sizes="(max-width:640px) 94vw, (max-width:1250px) 45vw, 27vw" /></a>
        <div className="jax-card-body">
      <div className="card-meta"><span>{item.condition || 'Confirm condition'}</span>{item.inventory > 0 && <span><Check size={14}/> In stock</span>}</div>
      <h2 className="jax-card-title"><a href={href}>{item.title}</a></h2>
            <p className="summary">{plainText(item.shortDescription || item.description)}</p>
      <div className="buy-row"><strong className="jax-card-price">{item.regularPrice&&<del>{money(item.regularPrice)}</del>}{item.price?money(item.price):'On request'}</strong><AddToCart item={item} /></div>
    </div>
  </article>;
}

function ProductGrid({ items, list = false }) {
  return <div className={list ? 'inventory-list' : 'jax-products'}>{items.map(item => <ProductCard key={item.id} item={item} />)}</div>;
}

const departments = ['liquidation-pallets', 'clothing', 'shoes', 'general-merchandise', 'toys', 'bedding', 'seasonal', 'sporting-goods', 'accessories', 'truckload'];


function BuyerGuides({photo}) {
  const published = new Set(articles().map(post => post.slug));
  const guides = [
    ['how-does-pallet-liquidation-work','How does pallet liquidation work?'],
    ['is-buying-liquidation-pallets-profitable','Can you make a profit reselling pallets?'],
    ['discount-store','How to open a discount store']
  ].filter(([slug]) => published.has(slug));
  if (!guides.length) return null;
  return <section className="buyerGuides">
    {photo && <img src={photo} loading="lazy" alt="Wrapped pallets of merchandise inside a warehouse"/>}
    <div>
      <div className="section-title"><div><p className="kicker">Buyer guides</p><h2>Before you buy</h2></div></div>
      {guides.map(([slug,title],index)=><a key={slug} href={'/blog/'+slug}>
        <span>0{index+1}</span>{title}<ArrowRight size={20}/>
      </a>)}
      <a className="textLink" href="/blog">View all guides <ArrowRight size={17}/></a>
    </div>
  </section>;
}

export function Home({cartId}) {
  const hasOrders=cartId && db().prepare('SELECT 1 FROM orders WHERE cart_id=? LIMIT 1').get(cartId);
  const inventory = products().filter(item => item.inventory > 0);
  const photographed = inventory.filter(item => item.images[0].startsWith('/uploads/'));
  const heroLots = [
    ['2f1ebeb7a7025073', 'Perfume pallets'],
    ['11e1f64d1f0f7342', 'Veja sneakers'],
    ['4b2582d120c7987c', 'Essentials hoodies'],
    ['b6d763a114eb0057', 'LEGO sets'],
  ];
  const slides = heroLots.flatMap(([file,title]) => {
    const item = photographed.find(row => row.images.some(src => src.includes(file)));
    return item ? [{ photo:item.images.find(src=>src.includes(file)), href:'/products/'+item.slug, title, shape:'catalog' }] : [];
  });
  if (!slides.length && photographed.length) {
    const item = photographed[0];
    slides.push({ photo:item.images[0], href:'/products/'+item.slug, title:item.title });
  }
  const items = inventory.sort(featuredOrder).slice(0,6);
  const organization = {'@context':'https://schema.org','@type':'OnlineStore',name:brand,url:absolute('/'),logo:absolute('/brand/outlet-logo-transparent.png')};
  return <main className="jax-shell home">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(organization)}}/>
    <section className="hero">
      <div className="copy">
        <p className="kicker">Outlet Wholesale Distributors</p>
        <h1>Wholesale pallets<span>.</span><br/>Bulk truckloads<span>.</span></h1>
        <p>Source apparel, tools and household goods by the lot. Compare quantities, condition and price before you buy.</p>
        <a className="jax-btn" href="/products">Shop inventory <ArrowRight size={19}/></a><a className="talk" href="/contact-us">Contact us <ArrowRight size={17}/></a>
      </div>
      <Showcase slides={slides}/>
    </section>
    <div className="visitBanner"><img src="/brand/visit-calendar.png" width="64" height="64" alt=""/><div><strong>Planning a warehouse visit?</strong><p>Place your order first, then choose a time on your confirmation page. Visits are by appointment only.</p></div>
      <nav>{hasOrders&&<a className="viewPurchases" href="/orders">View orders <ArrowRight size={16}/></a>}
      <a href="/faq#visits">How to book <ArrowRight size={16}/></a></nav>
    </div>
    <section id="categories">
      <div className="section-title"><div><p className="kicker">Inventory catalog</p><h2>Browse by category</h2></div><SearchButton label="Search products or brands"/></div>
      <nav className="department-strip" aria-label="Shop by category">
        {departments.map(slug => {
          const category = categories.find(entry => entry.slug === slug);
          const item = photographed.find(row => row.categories.includes(slug));
          if (!item || !category) return null;
          const photo = ['sporting-goods','accessories','truckload'].includes(slug) ? item.images[0] : '/brand/categories/'+slug+'.webp';
          return <a key={slug} href={'/category/' + slug}><img src={photo} loading="lazy" alt=""/><strong>{category.name}<ArrowRight size={17}/></strong></a>;
        })}
      </nav>
      <a className="textLink fullCatalog" href="/products">View full catalog <ArrowRight size={18}/></a>
    </section>
    <Featured><ProductGrid items={items}/></Featured>
    <BuyerGuides photo={photographed.find(p=>p.images[0].includes('ffd3033667b'))?.images[0]}/>

  </main>;
}
export function Catalog({ category, query }) {
  const all = products();
  const read = name => Array.isArray(query[name]) ? query[name][0] : query[name] || '';
  const search = read('q').trim().toLowerCase();
  const sort = read('sort');
  const view = read('view');
  const types = ['liquidation-pallets','truckload'];
  const type = types.includes(category?.slug) ? category.slug : types.includes(read('type')) ? read('type') : '';
  const departments = categories.filter(c=>!types.includes(c.slug))
    .map(c=>[c.slug,c.name,all.filter(p=>p.categories.includes(c.slug)).length])
    .filter(([, ,count])=>count).sort((a,b)=>b[2]-a[2] || a[1].localeCompare(b[1]));
  const requested = [category?.slug, query.dept].flat();
  const selected = departments.filter(([slug])=>requested.includes(slug)).map(([slug])=>slug);
  const number = key => read(key) && Number.isFinite(Number(read(key))) ? Math.max(0, Number(read(key))) * 100 : null;
  const min = number('min_price');
  const max = number('max_price');
  const eligible = all.filter(item => (!read("stock") || item.inventory > 0) && (!type || item.categories.includes(type))

    && (!search || search.split(/\s+/).every(word => [item.title, item.shortDescription, item.description, ...item.categories].join(' ').toLowerCase().includes(word)))
    && (!read('condition') || item.condition === read('condition'))
    && (!read('warehouse') || item.warehouse === read('warehouse'))
    && (item.price>0 || (min===null && max===null))
    && (min === null || item.price >= min) && (max === null || item.price <= max));
  const entries = departments.map(([slug,name]) => [
    slug, name, eligible.filter(item=>item.categories.includes(slug)).length
  ]).sort((a,b)=>b[2]-a[2]);
  const filtered = eligible.filter(item=>!selected.length || selected.some(slug=>item.categories.includes(slug)));
  filtered.sort((a, b) => {
    if (sort.startsWith('price_') && (!a.price || !b.price)) return Number(!a.price)-Number(!b.price);
    if (sort === 'price_asc') return a.price - b.price;
    if (sort === 'price_desc') return b.price - a.price;
    if (sort === 'name') return a.title.localeCompare(b.title);
    if (sort === 'newest') return b.created.localeCompare(a.created);
    return featuredOrder(a,b);
  });
  const total = Math.max(1, Math.ceil(filtered.length / 12));
  const page = Math.max(1, Math.min(total, parseInt(read('page'), 10) || 1));
  if (Number(read('page')) > total && !['q','dept','type','warehouse','condition','min_price','max_price','stock','view','sort'].some(k=>read(k))) notFound();
  const path = category ? '/category/'+category.slug : '/products';
  const copy = categoryCopy[category?.slug];
  const guides = copy && page===1 ? articles() : [];
  const options = name => [...new Set(all.map(item => item[name]).filter(Boolean))].sort();
  function pageLink(index, omit) {
    const params = new URLSearchParams();
    for (const slug of selected) if (slug!==omit && slug!==category?.slug) params.append('dept',slug);
    if (type && type!==category?.slug && omit!=='type') params.set('type',type);
    for (const key of ['q', 'condition', 'warehouse', 'min_price', 'max_price', 'sort', 'view', 'stock']) {
      if (key!==omit && read(key)) params.set(key, read(key));
    }
    if (index > 1) params.set('page', index);
    const target = category && (omit===category.slug || (omit==='type' && category.slug===type)) ? '/products' : path;
    return target + (params.size ? '?' + params : '') + '#lots';
  }
  const viewLink = mode => {
    const url = new URL(pageLink(page),'https://local');
    url.searchParams.set('view',mode);
    return url.pathname + url.search + url.hash;
  };
  const categoryChips = [...entries.filter(([slug])=>selected.includes(slug)).map(([slug,name])=>[slug,name])];
  if(type) categoryChips.unshift(['type',categories.find(c=>c.slug===type).name]);
  const active = ['q','condition','warehouse','min_price','max_price','stock'].filter(k=>read(k));
  return <main className="market">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(breadcrumbs(category?[['Inventory','/products'],[category.name,path]]:[['Inventory','/products']]))}}/>
    <div className="marketHero"><div className="jax-shell">
      <div className="catalogCopy"><p className="kicker">Wholesale catalog</p><h1>{category?.name || (categoryChips.length===1 ? categoryChips[0][1] : 'Shop inventory')}<i>.</i></h1>
      <p className="intro">{copy?.[1] || "Compare lot prices, quantities and condition before you stock your shelves."}</p><nav aria-label="Inventory shortcuts"><a href="#lots" className="jax-btn">Browse lots <ArrowRight size={17}/></a><SearchButton label="Search inventory"/></nav></div>
      <InventorySlides category={category?.slug || selected[0] || type}/>
    </div></div>
    <div className="jax-shell racks" id="lots">
    <div className="refine"><input type="checkbox" id="toggleFilters"/><label htmlFor="toggleFilters"><SlidersHorizontal size={19}/> Filters {active.length+categoryChips.length>0 && '('+(active.length+categoryChips.length)+')'}</label>
    <form action="/products#lots">
      <label>Search inventory<input name="q" defaultValue={read('q')} placeholder="Product or brand" /></label>
      <DepartmentChecks entries={entries} selected={selected}/>
      <Picker name="type" label="Lot type" value={type} options={[[ '', 'All lot types'],['liquidation-pallets','Pallets'],['truckload','Truckloads']]}/>
      <fieldset className="budget"><legend>Price per lot</legend><div className="pricePair">{['min','max'].map(k=><label key={k}>{k==='min'?'Min':'Max'} ($)<input type="number" min="0" step="0.01" placeholder={k==='min'?'0':'Any'} name={k+'_price'} defaultValue={read(k+'_price')}/></label>)}</div></fieldset>
      {['condition','warehouse'].map(k=><Picker key={k} name={k} label={k==='condition'?'Condition':'Warehouse'} value={read(k)} options={[['',k==='condition'?'All conditions':'All warehouses'],...options(k).map(v=>[v,v])]}/> )}
      <label className="stockOnly"><input type="checkbox" name="stock" value="1" defaultChecked={!!read('stock')}/> In stock only</label>
      <input type="hidden" name="view" value={view}/><input type="hidden" name="sort" value={sort}/>
      <button className="jax-btn">Apply filters <ArrowRight size={17}/></button><a href="/products#lots">Reset all</a>
    </form></div>
    <div className="results">
    <div className="tools"><strong>{filtered.length ? ((page-1)*12+1)+'–'+Math.min(page*12,filtered.length)+' of '+filtered.length+' lots':'No matching lots'}</strong>
      <form action={path+'#lots'}>{selected.filter(s=>s!==category?.slug).map(s=><input key={s} type="hidden" name="dept" value={s}/>)}{type && type!==category?.slug && <input type="hidden" name="type" value={type}/>}{[...active,'view'].map(k=><input type="hidden" name={k} value={read(k)} key={k}/>)}<Sort value={sort}/></form>
      {['grid','list'].map((mode,i)=><a key={mode} aria-label={mode+' view'} aria-current={(view==='list'?'list':'grid')===mode} href={viewLink(mode)}>{i?<List size={18}/>:<LayoutGrid size={18}/>}</a>)}
    </div>
    {(active.length>0 || categoryChips.length>0) && <div className="chips">
    {categoryChips.map(([key,label])=><a key={key} href={pageLink(1,key)} aria-label={'Remove '+label}>{label} ×</a>)}
    {active.map(k=>{
      return <a key={k} href={pageLink(1,k)}>{k==='stock'?'In stock':k.endsWith('_price')?k.slice(0,3)+' $'+read(k):read(k)} ×</a>
    })}</div>}
    {!filtered.length && <p>Try a broader search or <a href="/products#lots"><u>clear all filters</u></a>.</p>}
    <ProductGrid items={filtered.slice((page - 1) * 12, page * 12)} list={view === 'list'} />
    <Pager page={page} total={total} href={pageLink} />
    {copy && page===1 && <section className="categoryAdvice">
      <p className="kicker">{copy[0]}</p><h2>{copy[2]}</h2><p>{copy[3]}</p>
      <nav>{[copy[4], 'liquidation-inventory-receiving-and-sell-through-plan'].filter((s,i,a)=>a.indexOf(s)===i).map(slug=>{
        const guide=guides.find(post=>post.slug===slug);
        return guide && <a key={slug} href={'/blog/'+slug}>{guide.title} <ArrowRight size={15}/></a>;
      })}<a href="/shipping">Shipping &amp; pickup <ArrowRight size={15}/></a></nav>
    </section>}
    </div></div>
  </main>;
}

export function ProductDetail({ item }) {
  const inquiry = item.inquiryOnly && !item.inventory;
  const size = item.lotSize?.match(/^([0-9,]+) (.+)$/);
  const unitCost = item.price && size && Number(size[1].replaceAll(',', '')) > 0
    ? money(item.price / Number(size[1].replaceAll(',', ''))) + ' before freight'
    : null;
  const url = absolute('/products/'+item.slug);
  const department = categories.find(c=>c.slug===item.categories[0]);
  const trail = [['Inventory','/products']];
  if(department) trail.push([department.name,'/category/'+department.slug]);
  trail.push([item.title,'/products/'+item.slug]);
  const structured = {
    '@context': 'https://schema.org', '@type': 'Product', name: item.title, url, sku:item.id, category:department?.name,
    description: plainText(item.buyingNotes ? item.description : item.shortDescription || item.description),
    image: item.images.map(absolute),
    offers: inquiry ? undefined : { '@type': 'Offer', url, seller:{'@type':'Organization',name:brand},
      itemCondition: item.condition==='New' ? 'https://schema.org/NewCondition' : undefined, price: (item.price / 100).toFixed(2), priceCurrency: 'USD',
      availability: 'https://schema.org/' + (item.inventory ? 'InStock' : 'OutOfStock') },
  };
  return <main className="market detailMarket">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(breadcrumbs(trail))}}/>
    {!inquiry && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(structured)}}/>}
    <ShopEvent name="view_item" payload={{currency:'USD',value:item.price/100,items:[{item_id:item.id,item_name:item.title,price:item.price/100,quantity:1}]}}/>
    <div className="lotIntro"><div className="jax-shell">
    <nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/products">Inventory</a>{item.categories.map(slug=><a key={slug} href={'/category/'+slug}> / {categories.find(c=>c.slug===slug)?.name||slug}</a>)}</nav>
    <h1>{item.title}<i>.</i></h1><p>{structured.description}</p></div></div>
    <div className="jax-shell">
    <div className="lotSplit">
      <Gallery images={item.images} title={item.title}/>
      <aside><p className="kicker">Lot overview</p>{item.regularPrice&&<div className="giftDeal">Holiday · 15% off <del>{money(item.regularPrice)}</del></div>}<h2>{item.price?money(item.price):'On request'}</h2>
      <dl>{[['Availability',inquiry?'Ask sales to confirm':item.inventory?item.inventory+' available':'Out of stock'],['Lot size',item.lotSize],['Cost per unit',unitCost],['Condition',item.condition||'Contact us to confirm'],['Warehouse',item.warehouse],['Standard U.S. shipping',item.price?'$85 per pallet · Free at $4,900+':'Confirm with sales']].filter(row=>row[1]).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
      <AddToCart item={item} quantity />
      <a href="/faq#visits"><CalendarDays size={18}/>Warehouse visits after checkout</a>
      {!inquiry && <a href={'/contact-us?lot='+encodeURIComponent(item.slug)}>Ask about this lot <ArrowRight size={16}/></a>}</aside>
    </div>
    {item.description && <section className="moreLot"><h2>Buying notes</h2><RichText html={item.buyingNotes || item.description}/></section>}
    <Related item={item}/></div>
  </main>;
}
function Related({item}){
 const matches=products().filter(p=>p.id!==item.id&&p.inventory&&p.categories.some(c=>item.categories.includes(c))).slice(0,3);
 return matches.length?<section><p className="kicker">More inventory</p><h2>Similar lots</h2><ProductGrid items={matches}/></section>:null;
}

