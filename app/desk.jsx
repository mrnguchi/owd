import {LayoutGrid,Package,ShoppingBag,Inbox,TicketPercent,CalendarDays,Mail,Newspaper,Users,LogOut,ArrowRight,Store,Plus,ChevronLeft,ChevronRight,Search,SlidersHorizontal,Wallet,Clock3,Truck} from 'lucide-react';
import {DateTime} from 'luxon';
import {db,money} from '../lib/db.mjs';
import {articles} from '../lib/editorial.mjs';
import {categories} from '../lib/content.mjs';
import {adminSession} from '../lib/session.mjs';
import './desk.css';

const nav=[
 ['dashboard','Overview',LayoutGrid],['orders','Orders',ShoppingBag],['products','Inventory',Package],['messages','Inbox',Inbox],
 ['appointments','Visits',CalendarDays],['coupons','Coupons',TicketPercent],['blog','Articles',Newspaper],['email','Email log',Mail],['admins','Team',Users]
];
const count=sql=>db().prepare(sql).get().n;
const zone='America/Los_Angeles';
const link=(section,params={})=>'/admin/'+section+'?'+new URLSearchParams(params);

export async function Desk({section,id,signout,children}){
 const user=db().prepare('SELECT a.name FROM admins a JOIN admin_account_sessions s ON s.email=a.email WHERE s.id=?').get(await adminSession())?.name || 'Administrator';
 const current=section==='chat'?'messages':section;
 const tab=nav.find(([key])=>key===current);
 return <main className="desk">
   <div className="deskTop">
    <a href="/admin/dashboard" className="deskBrand"><img src="/brand/outlet-logo-transparent.png" width="155" alt="Outlet Wholesale Distributors"/></a>
    <nav aria-label="Main tools">{nav.slice(0,5).map(([key,label])=><a key={key} aria-current={key===current?'page':undefined} href={'/admin/'+key}>{label}</a>)}</nav>
    <div className="deskUser"><a href="/" title="View storefront" aria-label="View storefront"><Store size={18}/></a><span>{user.slice(0,1).toUpperCase()}</span><b>{user}</b><form action={signout}><button aria-label="Sign out" title="Sign out"><LogOut size={17}/></button></form></div>
   </div>
   <div className="deskBody">
    <nav className="deskRail" aria-label="All store tools">{nav.map(([key,label,Icon])=><a key={key} href={'/admin/'+key} title={label} aria-label={label} aria-current={key===current?'page':undefined}><Icon size={19}/><span>{label}</span></a>)}</nav>
    <div className="deskWork">
     {id&&<a className="deskBack" href={'/admin/'+current}><ChevronLeft size={16}/>{tab[1]}</a>}
     {current==='dashboard'||(!id&&['orders','products','blog','email'].includes(current))?children:<section className="deskPanel editor">{children}</section>}
    </div>
   </div>
 </main>
}

function Heading({title,note,children}){
 return <div className="deskHeading"><div><h1>{title}</h1><p>{note}</p></div>{children}</div>
}

export function Overview({list,query}){
 const days=[7,30,90].includes(+query.days)?+query.days:30;
 const today=DateTime.now().setZone(zone).startOf('day');
 const first=today.minus({days:days-1});
 const rows=db().prepare('SELECT o.created,o.status,coalesce(p.amount,o.total)+coalesce(b.amount,0) total FROM orders o LEFT JOIN payments p ON p.order_id=o.id LEFT JOIN pickup_balances b ON b.order_id=o.id WHERE o.created>=? ORDER BY o.created').all(first.toUTC().toISO());
 const paid=rows.filter(r=>['Paid','Fulfilled','Deposit paid'].includes(r.status));
 const sales=paid.reduce((s,r)=>s+r.total,0);
 const pending=count("SELECT count(*) n FROM orders WHERE status IN ('Pending review','Payment review required','Confirmed')");
 const ready=count("SELECT count(*) n FROM orders WHERE status='Paid'");
 const messages=count('SELECT count(*) n FROM messages m LEFT JOIN closed_messages c ON c.id=m.id WHERE c.id IS NULL');
 const issues=count("SELECT count(*) n FROM mail_queue WHERE status IN ('review','failed','retry')");
 const quotes=list.filter(x=>x.active&&x.inquiryOnly&&!x.price&&!x.inventory);
 const visible=list.filter(x=>x.active&&x.price>=5000);
 const available=visible.filter(x=>x.inventory>0);
 const low=available.filter(x=>x.inventory<=3);
 const step=days===7?1:days/10;
 const buckets=Array.from({length:days/step},(_,i)=>{
  const start=first.plus({days:i*step}),end=start.plus({days:step});
  const orders=rows.filter(r=>r.created>=start.toUTC().toISO()&&r.created<end.toUTC().toISO());
  return {label:start.toFormat(days===7?'ccc':'M/d'),period:start.toFormat('MMM d')+(step>1?' – '+end.minus({days:1}).toFormat('MMM d'):''),total:orders.length,paid:orders.filter(r=>['Paid','Fulfilled'].includes(r.status)).length}
 });
 const peak=Math.max(1,...buckets.map(b=>b.total));
 return <>
  <Heading title="Store overview" note={today.toFormat('cccc, LLLL d, yyyy')+' · Bakersfield, CA'}>
    <div className="deskRange">{[7,30,90].map(n=><a key={n} aria-current={days===n?'true':undefined} href={'?days='+n}>{n} days</a>)}</div>
  </Heading>
  <div className="deskGrid">
    <section className="deskPanel salesTile">
     <div className="deskBetween"><span><Wallet size={18}/> Payments received</span><small>USD</small></div>
     <strong>{money(sales)}</strong><p>{paid.length} orders with payment · Last {days} days</p>
     <div className="deskActions"><a href="/admin/orders">View orders <ArrowRight size={16}/></a><a href="/admin/products/new"><Plus size={16}/>Add lot</a></div>
    </section>
    <div className="deskStats">{[
      ['Needs review',pending,'orders?filter=Review',Clock3],['Paid orders',ready,'orders?filter=Paid',Truck],
      ['Open messages',messages,'messages?state=open',Inbox],['Mail issues',issues,'email?filter=Issues',Mail]
    ].map(([title,value,url,Icon])=><a key={title} href={'/admin/'+url}><span>{title}<Icon size={17}/></span><strong>{value}</strong></a>)}</div>
    <section className="deskPanel chart">
     <div className="deskBetween"><h2>Order volume</h2><b>{rows.length} total</b></div>
     <div className="legend"><span>Paid</span><span>Other orders</span></div>
     <div className="bars">{buckets.map(b=><div key={b.label} title={b.period+' · '+b.paid+' paid of '+b.total} aria-label={b.period+' · '+b.paid+' paid of '+b.total}>
       <b>{b.total||''}</b><div className={b.total?"":"emptyBar"} style={{height:(b.total/peak*70)+'%'}}><i style={{height:(100*b.paid/(b.total||1))+'%'}}/></div><small>{b.label}</small>
     </div>)}</div>
    </section>
    <div className="deskSide">
     <section className="deskPanel">
      <div className="deskBetween"><h2>Inventory</h2><a href="/admin/products" aria-label="Manage inventory"><ArrowRight size={18}/></a></div>
      <strong>{available.length} <small>of {visible.length} lots in stock</small></strong>
      <div className="stockBar"><i style={{width:available.length*100/(visible.length||1)+'%'}}/></div>
      {[['Low stock',low.length,'Low stock'],['Out of stock',visible.length-available.length,'Out of stock'],['Quote only',quotes.length,'Quote only'],['Hidden',list.length-visible.length-quotes.length,'Hidden']].map(([title,n,f])=><a className="stockRow" key={title} href={link('products',{filter:f})}>{title}<b>{n}</b></a>)}
     </section>
     <a className="deskPromo" href="/admin/coupons/new"><TicketPercent/><span>Create a coupon</span><ArrowRight size={18}/></a>
    </div>
    <Orders compact query={query}/>
  </div>
 </>
}

function Table({section,query,title,headers,rows,filters,compact=false,action}){
 const q=String(query.q||'').trim().slice(0,100),filter=filters.includes(query.filter)?query.filter:'';
 const matches=rows.filter(r=>(!filter||r.tags.includes(filter))&&r.search.toLowerCase().includes(q.toLowerCase()));
 const size=compact?5:15,max=Math.max(1,Math.ceil(matches.length/size)),page=Math.min(max,Math.max(1,Math.floor(Number(query.page)||1)));
 const params={q,filter,...(compact?{days:String(query.days||30)}:{})};
 const href=change=>link(section,{...params,...change});
 return <div className={compact?'recentDesk':''}>
  {!compact&&<Heading title={title} note={matches.length+' of '+rows.length+' records'}>{action}</Heading>}
  <section className="deskPanel deskTable">
   <div className="tableTools">
    {compact&&<h2>Recent orders</h2>}
    <form action={'/admin/'+section}><Search size={16}/><input name="q" type="search" aria-label={'Search '+title} defaultValue={q} placeholder="Search…" maxLength={100}/><input type="hidden" name="filter" value={filter}/>{compact&&<input type="hidden" name="days" value={params.days}/>}<button aria-label="Run search"><ArrowRight size={16}/></button></form>
    <details><summary><SlidersHorizontal size={15}/>{filter||'Filter'}</summary><div>{['',...filters].map(f=><a key={f} href={href({filter:f})} aria-current={f===filter?'true':undefined}>{f||'All records'}</a>)}</div></details>
    {(q||filter)&&<a href={'/admin/'+section}>Clear</a>}
   </div>
   <div className="tableScroll"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}<th aria-label="Open"/></tr></thead>
   <tbody>{matches.slice((page-1)*size,page*size).map(row=><tr className={row.url?.startsWith("/admin/orders/")?"openOrder":undefined} key={row.id||row.url}>{row.cells.map((cell,i)=><td key={i}>{i===0&&row.url?<a href={row.url}>{cell}</a>:cell}</td>)}<td>{row.url&&<a aria-label={'Open '+row.name} href={row.url}><ChevronRight size={16}/></a>}</td></tr>)}</tbody></table></div>
   {!matches.length&&<p className="deskEmpty">{rows.length?'No matches. Try another search or filter.':'No records yet.'}</p>}
   <div className="deskPages">{compact?<a href="/admin/orders">All orders <ArrowRight size={15}/></a>:<span>{matches.length} results</span>}
    {page>1&&<a href={href({page:page-1})} aria-label="Previous page"><ChevronLeft size={16}/></a>}
    <span>{page} / {max}</span>
    {page<max&&<a href={href({page:page+1})} aria-label="Next page"><ChevronRight size={16}/></a>}
   </div>
  </section>
 </div>
}

function Badge({value}){
 const tone=['Paid','Fulfilled','In stock','Published'].includes(value)?'ok':['Hidden','Draft','Cancelled','Out of stock'].includes(value)?'off':'wait';
 return <span className={'deskBadge '+tone}>{value}</span>
}

export function Orders({query,compact=false}){
 const rows=db().prepare("SELECT id,created,status,total,json_extract(customer,'$.name') name,json_extract(customer,'$.email') email FROM orders ORDER BY created DESC").all().map(o=>{
  const ref=o.id.slice(0,12).toUpperCase();
  return {url:'/admin/orders/'+o.id,name:ref,tags:[o.status,...(['Pending review','Confirmed','Payment review required'].includes(o.status)?['Review']:[])],search:[ref,o.email,o.name].join(' '),
   cells:[ref,o.name,money(o.total),<Badge key="status" value={o.status}/>,DateTime.fromISO(o.created).setZone(zone).toFormat('MMM d, yy')]}
 });
 return <Table title="Orders" section={compact?'dashboard':'orders'} query={query} compact={compact} filters={['Review','Deposit paid','Paid','Fulfilled','Cancelled']} headers={['Order ID','Customer','Total','Status','Date']} rows={rows}/>
}

export function Inventory({list,query}){
 const rows=list.map(x=>{
  const category=categories.find(c=>c.slug===x.categories[0])?.name||'Uncategorized';
  const status=x.active&&x.inquiryOnly&&!x.price&&!x.inventory?'Quote only':!x.active||x.price<5000?'Hidden':!x.inventory?'Out of stock':x.inventory<=3?'Low stock':'In stock';
  return {url:'/admin/products/'+x.id,name:x.title,tags:[status,category,...(status==='Low stock'?['In stock']:[])],search:[x.title,x.slug,category,x.condition].join(' '),
   cells:[<span className="deskLot" key="lot"><img loading="lazy" alt="" src={x.images[0]}/>{x.title}</span>,category,x.price?money(x.price):'On request',x.inventory,<Badge key="status" value={status}/>]}
 });
 return <Table section="products" title="Inventory" query={query} filters={['In stock','Low stock','Out of stock','Quote only','Hidden',...new Set(rows.map(r=>r.tags[1]))]} headers={['Product','Category','Price','Available','Status']} rows={rows} action={<a className="deskPrimary" href="/admin/products/new"><Plus size={16}/>Add product</a>}/>
}

export function Library({query}){
 const rows=articles(false).filter(a=>!/(^|\/)(feed|embed)$/.test(a.slug)).map(a=>{
  const status=a.published?'Published':'Draft';
  return {url:'/admin/blog/'+a.slug,name:a.title,search:a.title+' '+a.slug,tags:[status],cells:[a.title,<Badge key="status" value={status}/>]}
 });
 return <Table section="blog" title="Articles" query={query} headers={['Article','Status']} filters={['Published','Draft']} rows={rows} action={<a className="deskPrimary" href="/admin/blog/new"><Plus size={16}/>Write article</a>}/>
}

export function EmailAdmin({query}){
 const rows=db().prepare('SELECT id,order_id,subject,recipient,status,attempts,created,error FROM mail_queue ORDER BY created DESC').all().map(m=>({
  id:m.id,url:m.order_id?'/admin/orders/'+m.order_id:null,name:m.subject,search:[m.subject,m.recipient,m.error].join(' '),
  tags:[m.status,...(['review','failed','retry'].includes(m.status)?['Issues']:[])],
  cells:[m.subject,m.recipient,m.status,m.attempts,m.error||'—',DateTime.fromISO(m.created).setZone(zone).toFormat('MMM d, HH:mm')]
 }));
 return <Table section="email" title="Email log" query={query} filters={['Issues','queued','sending','sent','retry','review','failed']} headers={['Subject','Recipient','Status','Attempts','Error','Created (PT)']} rows={rows}/>
}
