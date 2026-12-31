import FAQ from '../faq';
import { visitPercent as faqPercent, visitThreshold as faqThreshold } from '../../lib/appointments.mjs';
import Returns from '../returns';
import { cookies } from 'next/headers';
import { notFound, permanentRedirect, redirect } from 'next/navigation';
import { categories, pages, plainText } from '../../lib/content.mjs';
import { cartLines, db, products, product } from '../../lib/db.mjs';
import { adminSession } from '../../lib/session.mjs';
import { Blog } from '../knowledge';
import { Catalog, Home, Inquiry, ProductDetail, RichText } from '../store';
import { Admin, Cart, Checkout, Confirmation, OrderHistory, Login } from '../commerce';
import { visitMinimum } from '../../lib/appointments.mjs';
import legacy from '../../content/legacy-routes.json';

import About from '../about';
const pageTitles = { 'about-us': 'About us', faq: 'Buying FAQs', shipping: 'Shipping & delivery', 'return-refund': 'Returns & refunds', 'sell-inventory': 'Sell inventory' };
const aliases = { 'products/fishing-gear-wholesale-pallet-120-150-items': '/products/fishing-gear-pallet', pallets: '/products', shop: '/products', contact: '/contact-us', 'category/salvage': '/category/liquidation-pallets', 'category/b-stock': '/category/liquidation-pallets', 'category/closeouts': '/category/liquidation-pallets', 'category/lots': '/category/liquidation-pallets', 'category/comforter-sets': '/category/bedding' };
const categoryBySlug = slug => categories.find(category => category.slug === slug);
import { article as postBySlug, articles } from '../../lib/editorial.mjs';
const knownPage = slug => Object.hasOwn(pageTitles, slug) && Object.hasOwn(pages, slug);

import { absolute, breadcrumbs, jsonLd, categoryCopy, productTitle, brand, indexable, publicGuides } from '../../lib/seo.mjs';
import covers from '../../content/guide-images.json';

const descriptions = {
 'about-us':'Meet Outlet Wholesale Distributors in Bakersfield, California. Explore wholesale pallets and truckloads for independent retailers, online sellers and bulk buyers.',
 faq:'Answers about wholesale orders, stock availability, pallet quantities, warehouse appointments and delivery.',
 shipping:'Compare standard U.S. freight, warehouse pickup and international shipping options for your wholesale order.',
 'return-refund':'Review the 15-day return request window, what to document on arrival and how to contact the sales team about a refund.',
 'sell-inventory':'Contact Outlet Wholesale Distributors about surplus merchandise and provide details about quantities, condition and location.',
 'contact-us':'Ask about a specific lot, confirm stock or contact the sales team about delivery, pickup and existing orders.'
};

export async function generateMetadata({params, searchParams}) {
 const {path=[]}=await params;
 const query=await searchParams;
 const [section,slug]=path;
 const route='/'+path.join('/');
 let title,description,image='/brand/guides/warehouse-near-me.webp',article=false;
 let canonical=route,filtered=false;
 const privatePage={robots:{index:false,follow:false}};
 if(!section){
   title='Wholesale Liquidation Pallets & Truckloads';
   description='Shop wholesale clothing, shoes, tools, electronics and mixed retail inventory. Compare pallet prices, photos and lot sizes at Outlet Wholesale Distributors.';
 } else if(section==='products' && slug && path.length===2){
   const item=product(slug);
   if(!item)return privatePage;
   title=productTitle(item);
   description=plainText(item.seoDescription || item.shortDescription || item.description).slice(0,165);
   image=item.images[0] || image;
 } else if(section==='category' && path.length===2 && categoryBySlug(slug)){
   const cat=categoryBySlug(slug);
   [title,description]=categoryCopy[slug] || [cat.name,cat.seoDescription];
   const first=products().find(p=>p.categories.includes(slug));
   if(!first)return privatePage;
   image=first.images[0]||image;
 } else if(section==='products' && !slug){
   title='Wholesale Pallets & Truckloads for Sale';
   description='Search liquidation inventory by category, condition and price. Compare photos, lot sizes and availability before ordering pallets or truckloads.';
 } else if(section==='blog' && !slug){
   title='Knowledge Center & Buyer Guides';
   description='Learn how to read manifests, check a liquidation supplier, calculate delivered costs and plan your first pallet purchase.';
 } else if(section==='blog' && path.length===2){
   const post=postBySlug(slug);
   if(!post)return privatePage;
   article=true;title=post.title;description=plainText(post.excerpt).slice(0,165);image=covers[slug]?.src||image;
 } else if(section==='buying-guides' && Object.hasOwn(legacy.guides,slug) && publicGuides(slug)){
   const guide=legacy.guides[slug];
   title=guide.title;description=guide.meta_description;article=true;
 } else if(path.length===1 && Object.hasOwn(descriptions,section)){
   title=section==='contact-us'?'Contact Sales':pageTitles[section];description=descriptions[section];
 } else return privatePage;
 if(section==='category'||(!slug&&['products','blog'].includes(section))){
   filtered=['q','condition','warehouse','stock','min_price','max_price','type','dept','sort','view','topic','category'].some(k=>!!query[k]);
   const page=Number(query.page);
   if(!filtered && Number.isSafeInteger(page)&&page>1){
     canonical+='?page='+page;
     title+=' – Page '+page;
     description='Page '+page+'. '+description;
   }
 }
 if(!section) image='/brand/owd-share.jpg';
 const fullTitle=title.length>42 ? title+' | OWD' : title+' | '+brand;
 const social=section?{title:fullTitle,description}:{title:brand,description:'Shop bulk lots of sneakers, clothing, toys and tools. Compare prices and photos before you order.'};
 return {title:{absolute:fullTitle},description,alternates:{canonical},
   ...(filtered?{robots:{index:false,follow:indexable}}:{}),
   openGraph:{...social,siteName:brand,url:canonical,type:article?'article':'website',images:[{url:image,alt:title,...(!section?{width:1200,height:630,type:'image/jpeg'}:{})}]},
   twitter:{card:'summary_large_image',...social,images:[image]}};
}

export default async function SitePage({ params, searchParams }) {
  const { path = [] } = await params;
  const query = await searchParams;
  const [section, slug, subpage] = path;
  const route = path.join('/');
  if (!path.length) return <Home />;
  if (Object.hasOwn(legacy.redirects, '/' + route)) permanentRedirect(legacy.redirects['/' + route]);
  if (Object.hasOwn(aliases, route)) permanentRedirect(aliases[route]);
  if (path.at(-1) === 'index.html') {
    const target = path.slice(0, -1).map(encodeURIComponent).join('/');
    if (!target || target !== route) permanentRedirect('/' + target);
  }
  if (section === 'products') {
    if (path.length === 1) {
      if (typeof query.category === 'string' && categoryBySlug(query.category)) {
        const { category, ...rest } = query;
        const filters = new URLSearchParams();
        for (const [key, value] of Object.entries(rest)) {
          for (const item of Array.isArray(value) ? value : [value]) filters.append(key, item);
        }
        permanentRedirect('/category/' + encodeURIComponent(category) + (filters.size ? '?' + filters : ''));
      }
      return <Catalog query={query} />;
    }
    const item = product(slug);
    if (!item && path.length === 2) notFound();
    if (item && path.length === 2) return <ProductDetail item={item} />;
    if (subpage === 'warehouse-visit') redirect('/faq#visits');
  }
  if (section === 'category' && path.length === 2) {
    const category = categoryBySlug(slug);
    if (!category) notFound();
    if (category) return <Catalog category={category} query={query} />;
  }
  if (section === 'buying-guides' && path.length === 2 && Object.hasOwn(legacy.guides, slug)) {
    const guide = legacy.guides[slug];
    const destination = guide.category_slug ? '/category/' + encodeURIComponent(guide.category_slug)
      : guide.search_term ? '/products?q=' + encodeURIComponent(guide.search_term) : '/products';
    return <main className="jax-shell page-content">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd({'@context':'https://schema.org','@type':'Article',headline:guide.title,description:guide.meta_description,mainEntityOfPage:absolute('/'+route),publisher:{'@type':'Organization',name:brand}})}}/>
      <a href="/blog">Buyer guides</a><h1>{guide.title}</h1><p>{guide.intro}</p>
      <p><a className="jax-btn" href={destination}>{guide.shop_label}</a></p>
      {guide.sections.map(entry => <section key={entry.heading}><h2>{entry.heading}</h2><RichText html={entry.body} /></section>)}
      <section><h2>Frequently asked questions</h2>{guide.faqs.map(entry => <details key={entry.question}><summary>{entry.question}</summary><p>{entry.answer}</p></details>)}</section>
    </main>;
  }
  if (section === 'blog') {
    if (path.length === 1) return <Blog posts={articles()} query={query} />;
    if (slug === 'feed') permanentRedirect('/blog');
    if (slug === 'embed') permanentRedirect('/blog/how-does-pallet-liquidation-work');
    const post = path.length === 2 && postBySlug(slug);
    if (post) return <Blog post={post} />;
  }
  if (section === 'news' && path.length === 2 && postBySlug(slug)) permanentRedirect('/blog/' + encodeURIComponent(slug));
  if (route === 'about-us') return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(breadcrumbs([['About us','/about-us']]))}}/>
    <About/>
  </>;
  if (route === 'faq') return <>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(breadcrumbs([[pageTitles.faq,'/faq']]))}}/>
    <FAQ threshold={'$'+(faqThreshold/100).toLocaleString('en-US')} percent={faqPercent}/>
  </>;
  if (route === 'contact-us') return <Inquiry query={query} />;
  if (route === "return-refund") return <Returns/>;
  if (path.length === 1 && knownPage(section)) return <main className="jax-shell page-content"><script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(breadcrumbs([[pageTitles[section],'/'+route]]))}}/><RichText html={pages[section]} /></main>;
  if (route === 'login' || route === 'admin/login') {
    if (await adminSession()) redirect('/admin/dashboard');
    return <Login query={query} />;
  }
  if (section === 'admin') {
    if (!(await adminSession())) redirect('/login');
    if (path.length === 1) redirect('/admin/dashboard');
    if (path.length === 2 || (path.length === 3 && ['products', 'orders', 'coupons', 'blog'].includes(slug))) return <Admin section={slug} id={subpage} query={query} />;
  }
  if (route === 'orders') return <OrderHistory cartId={(await cookies()).get('outlet_cart')?.value}/>;
  if (route === 'cart' || route === 'checkout' || (section === 'order-confirmation' && path.length === 2)) {
    const id = (await cookies()).get('outlet_cart')?.value;
    if (route === 'cart') return <Cart id={id} query={query} />;
    if (route === 'checkout') {
      const lines = cartLines(id);
      if (!lines.length) redirect('/cart');
      if (lines.some(({ item, quantity }) => !item || item.inventory < quantity)) redirect('/cart?issue=stock');
      return <Checkout lines={lines} query={query} id={id} />;
    }
    const order = id && db().prepare('SELECT id, status, total, customer, items, created FROM orders WHERE id = ? AND cart_id = ?').get(slug, id);
    if (order) return <Confirmation order={order} query={query} />;
    notFound();
  }
  const match = categoryBySlug(path.at(-1));
  if (match && path.length <= 2) permanentRedirect('/category/' + encodeURIComponent(match.slug));
  const lot = path.length > 1 && product(path.at(-1));
  if (lot) permanentRedirect('/products/' + encodeURIComponent(lot.slug));
  notFound();
}








