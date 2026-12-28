import { absolute, breadcrumbs, jsonLd, brand } from '../lib/seo.mjs';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import {ArrowRight,ArrowLeft,Search,Clock3} from 'lucide-react';
import {articles} from '../lib/editorial.mjs';

import {cleanHtml,plainText} from '../lib/content.mjs';
import Pager from './Pager';
import UnitTool from './unit-tool';
import './knowledge.css';

import covers from '../content/guide-images.json';
const order = ["how-to-evaluate-a-liquidation-manifest","liquidation-supplier-verification-checklist","planning-liquidation-inventory-for-live-sales","liquidation-inventory-receiving-and-sell-through-plan","international-liquidation-landed-cost-checklist","how-does-pallet-liquidation-work","is-buying-liquidation-pallets-profitable","discount-store","amazon-pallets","what-to-look-for-when-buying-a-pallet"];
const topics=['Getting started','Sourcing','Shipping & logistics','Reselling','Retail news'];
function topicFor(slug){
 if(/golocal|slows|election|forced|collaboration|circular|j-c-|expands|levi|off-price/.test(slug))return topics[4];
 if(/international|receiving|truckload/.test(slug))return topics[2];
 if(/live-sales|reselling|store|profitable|flea|flipping/.test(slug))return topics[3];
 if(/what-|how-does|license|benefits/.test(slug))return topics[0];
 return topics[1];
}
function guideBody(post){
 const source=post.body.replace(/<p\b[^>]*>[\s\S]*?<\/p>/gi,paragraph=>{
  const text=plainText(paragraph);
  if(/^Come Visit us at our Warehouse/i.test(text))return '<p><a href="/contact-us">Contact our team</a> to confirm the warehouse location and arrange a visit.</p>';
  if(/^(Outlet Wholesale Distributors North America.*325 East|Hours of Operation.*Eastern Time|Email:.*305\) 887-1486)/i.test(text))return '';
  return paragraph.replace(/<a [^>]*href="tel:\+13058871486"[^>]*>.*?<\/a>/gi,'<a href="/contact-us">our sales team</a>');
 });
 return cleanHtml(source.split(/<div class="ct-share-box|<section class="ct-author/)[0]);
}
function Scene({item,variant}){
 const cover=covers[item.slug] || {src:'/brand/guide-warehouse-aisle.png',alt:''};
 return <div className={'storyScene '+variant}>
  <Image width={1280} height={780} sizes={variant==='guidePhoto'?'(max-width:720px) 94vw, 33vw':'(max-width:800px) 95vw, 64vw'} loading={variant==='guidePhoto'?'lazy':'eager'} src={cover.src} alt={cover.alt}/>
 </div>
}
function library(posts){

 return posts.filter(p=>!['feed','embed'].includes(p.slug)).map((p,i)=>{
  const pick=order.includes(p.slug);
  const text=plainText(guideBody(p));
  const excerpt=plainText(p.excerpt).trim()||text;
  const title=plainText(p.title.split('|')[0]).trim();
  return {slug:p.slug,title,excerpt:excerpt.length>150?excerpt.slice(0,148).replace(/\s+\S*$/,'')+'…':excerpt,
   topic:topicFor(p.slug),
   minutes:Math.max(1,Math.ceil(text.split(/\s+/).length/220)),search:[title,excerpt,text].join(' ').toLowerCase(),
   rank:pick?order.indexOf(p.slug):100+(topicFor(p.slug)===topics[4]?1:0)};
 }).sort((a,b)=>a.rank-b.rank);
}
function Meta({item}){return <div className="guideMeta">{item.topic}<span><Clock3 size={14}/>{item.minutes} min read</span></div>}
function Cards({items}){
 return <div className="guideCards">{items.map(item=><article key={item.slug}><a href={'/blog/'+item.slug}>
  <Scene item={item} variant="guidePhoto"/>
  <Meta item={item}/><h3>{item.title}</h3><p>{item.excerpt}</p><strong>Read article <ArrowRight size={16}/></strong>
 </a></article>)}</div>
}
export function Blog({posts,post,query={}}){
 const all=library(posts||articles());
 if(post)return <Reading post={post} all={all}/>;
 const read=k=>typeof query[k]==='string'?query[k].trim():'';
 const q=read('q').slice(0,100),topic=topics.includes(read('topic'))?read('topic'):'';
 const feature=all.find(a=>a.slug==="how-to-evaluate-a-liquidation-manifest")||all[0];
 const matches=(!topic&&!q?[...all.slice(1),...all.slice(0,1)]:all).filter(a=>(!topic||a.topic===topic)&&q.toLowerCase().split(/\s+/).every(word=>a.search.includes(word)));
 const total=Math.max(1,Math.ceil(matches.length/9)),page=Math.min(total,Math.max(1,parseInt(read('page'))||1));
 if(!q && !topic && Number(read('page'))>total) notFound();
 function url(t,index=1){
  const args=new URLSearchParams();
  if(q)args.set('q',q);
  if(t)args.set('topic',t);
  if(index>1)args.set('page',index);
  return '/blog'+(args.size?'?'+args:'')+'#library';
 }
 return <main className="knowledge">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(breadcrumbs([['Knowledge Center','/blog']]))}}/>
  <section className="learnHero"><div className="jax-shell">
   <div><p className="kicker">Buyer guides</p><h1>Knowledge center<i>.</i></h1>
   <p>Learn how to choose a pallet, check a manifest and work out what each item costs before you buy.</p>
   <form role="search" action="/blog#library"><Search size={20}/><input type="search" aria-label="Search guides" name="q" maxLength={100} defaultValue={q} placeholder="Search articles and guides"/>
   {topic&&<input type="hidden" name="topic" value={topic}/>}<button aria-label="Search articles"><ArrowRight size={20}/></button></form>
   <UnitTool/></div>
   {feature&&<a className="leadGuide" href={'/blog/'+feature.slug}><Scene item={feature} variant="featureScene"/><div className="leadCaption"><small>Featured guide</small><strong>{feature.title} <ArrowRight/></strong></div></a>}
  </div></section>
  <section id="library" className="jax-shell">
   <h2>{q?'Results for “'+q+'”':'Explore articles'} <span>{matches.length}</span></h2>
   <nav className="topics" aria-label="Article topics">{['',...topics].map(t=><a key={t} aria-current={t===topic?'page':undefined} href={url(t)}>{t||'All articles'}</a>)}</nav>
   {q&&<a className="resetGuides" href="/blog#library">Clear search and filters</a>}
   {matches.length?<Cards items={matches.slice((page-1)*9,page*9)}/>:<p>No articles found. Try “pallets”, “shipping” or a different topic.</p>}
   <Pager total={total} page={page} label="article page" href={i=>url(topic,i)}/>
  </section>
 </main>
}

function Reading({post,all}){
 const item=all.find(p=>p.slug===post.slug);
 if(!item)return null;
 const headings=[];
 const html=guideBody(post).replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi,(_,title)=>{
   const text=plainText(title).trim();
   if(!text)return '';
   headings.push(text);
   return '<h2 id="section-'+headings.length+'">'+title+'</h2>';
 });
 const related=all.filter(p=>p.slug!==item.slug).sort((a,b)=>Number(b.topic===item.topic)-Number(a.topic===item.topic)).slice(0,3);
 const route='/blog/'+item.slug;
 const schema={'@context':'https://schema.org','@type':'Article',headline:item.title,description:item.excerpt,
   mainEntityOfPage:absolute(route),image:absolute(covers[item.slug]?.src || '/brand/guide-warehouse-aisle.png'),
   publisher:{'@type':'Organization',name:brand,url:absolute('/')}};
 const [department,caption]=/clothing|nordstrom|victoria|apparel|fashion|clothes/.test(item.slug)
   ? ['clothing','Shop clothing pallets'] : /truckload|international/.test(item.slug)
   ? ['truckload','Browse truckloads'] : /amazon-pallets|electronics/.test(item.slug)
   ? ['amazon-returns','Shop Amazon returns'] : ['liquidation-pallets','Shop liquidation pallets'];
 return <main className="knowledge jax-shell reading">
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(schema)}}/>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(breadcrumbs([['Knowledge Center','/blog'],[item.title,route]]))}}/>
  <a className="guideBack" href="/blog"><ArrowLeft size={16}/>Knowledge center</a>
  <Meta item={item}/><h1>{item.title}</h1>
  <p className="guideIntro">{item.excerpt}</p>
  <div className="readLayout">
    <article><Scene item={item} variant="readCover"/><div className="articleBody" dangerouslySetInnerHTML={{__html:html}}/></article>
    <aside>{headings.length>0&&<nav aria-label="Article sections"><strong>In this guide</strong>{headings.map((t,i)=><a key={i} href={'#section-'+(i+1)}>{t}</a>)}</nav>}
      <UnitTool/><a className="jax-btn" href={'/category/'+department}>{caption} <ArrowRight size={17}/></a>
    </aside>
  </div>
  {related.length>0&&<section><h2>Keep reading</h2><Cards items={related}/></section>}
 </main>
}






