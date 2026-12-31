import {holidaySavings} from '../lib/holiday.mjs';
import './orders.css';
import {OrderUpdate} from './order-update';
import {Desk, Overview, Orders, Inventory, Library, EmailAdmin} from './desk';
import { ShopEvent } from './analytics';
import { cartLines, db, money, products } from '../lib/db.mjs';
import { changeCart, login, logout } from './actions';
import CheckoutForm from './checkout-form';
import { paymentsEnabled } from '../lib/paymegate.mjs';
import countries from 'country-list';
import './checkout.css';
import { notFound } from 'next/navigation';

import { cartOptions, cartQuote } from '../lib/coupons.mjs';
import { ArrowRight, ArrowLeft, ShoppingCart, LockKeyhole, CheckCircle2, Trash2, Truck, Minus, Plus } from 'lucide-react';
import './basket.css';
import { appointmentDue, visitMinimum, visitStatus } from '../lib/appointments.mjs';
import { VisitCalendar, AppointmentsAdmin, CartOptions, CouponAdmin, OrderCommerce } from './commerce-controls';
import { BlogAdmin, ProductAdmin } from './editorial-admin';
import { Accounts, Messages } from './admin-controls';
export function Cart({ id, query, drawer=false }) {
  const lines = cartLines(id);
  const usable = lines.length && lines.every(({ item, quantity }) => item && item.inventory >= quantity);
  const options = cartOptions(id);
  const quote = cartQuote(lines, options);
  const count=lines.reduce((sum,line)=>sum+line.quantity,0);
  const visit=options.visit;
  const mismatch=visit && (lines.length!==1 || lines[0].productId!==visit.productId || lines[0].quantity!==visit.quantity || lines[0].item?.inventory<visitMinimum);
  const ready=usable && !mismatch && (!options.coupon || quote.coupon);
  const issue=query.issue==='coupon'?'That coupon is unavailable for this cart.':query.issue==='offer'?'An offer needs two different lots and an amount or message.':'Check the available quantities before checking out.';
  const Container=drawer?'div':'main';
  return <Container className={drawer?'basket':'jax-shell basket'}>
    {!drawer&&<>
    <a className="keepShopping" href="/products"><ArrowLeft size={17}/>Continue shopping</a>
    <div className="basketTitle"><h1>Your cart<i>.</i></h1><span>{count} {count===1?'item':'items'}</span></div>
    </>}
    {query.issue && <p className="basketAlert" role="alert">{issue}</p>}
    {!lines.length ? <section className="basketEmpty"><ShoppingCart size={42}/><h2>Your cart is empty</h2><a className="jax-btn" href="/products">Browse inventory <ArrowRight size={18}/></a></section> :
    <div className="basketLayout">
      <section aria-label="Cart items">
        {query.added==='1'&&!query.issue&&<p className="basketAlert" role="status"><CheckCircle2 size={18}/>Product added to cart.</p>}
        <div className="basketCols basketLabels"><span>Product</span><span>Unit price</span><span>Quantity</span><span>Subtotal</span></div>
        {lines.map(({item,productId,quantity})=>{
          const title=item?.title||'Unavailable lot';
          const limit=Math.min(item?.inventory||0,99);
          return <article className="basketCols basketLine" key={productId}>
            {item?<a className="basketItem" href={'/products/'+item.slug}>
              <img src={item.images[0]} alt=""/><span><strong>{title}</strong>
              {item.sku&&<small>SKU {item.sku}</small>}<small>{item.condition||'Confirm condition'}</small>
              <small>{item.inventory} available</small>{item.regularPrice&&<small>Holiday · 15% off</small>}</span></a>:<strong>{title}</strong>}
            <span className="basketUnit">{item&&money(item.price)}<small> each</small></span>
            {limit>0?<form className="stepper" action={changeCart}>
              <input type="hidden" name="product" value={productId}/>
              <button name="quantity" value={Math.min(limit,quantity-1)} disabled={quantity===1} aria-label={'Decrease quantity for '+title}><Minus size={15}/></button>
              <output aria-label={'Quantity for '+title}>{quantity}</output>
              <button name="quantity" value={quantity+1} disabled={quantity>=limit} aria-label={'Increase quantity for '+title}><Plus size={15}/></button>
            </form>:<span/>}
            <strong className="linePrice">{item&&money(item.price*quantity)}</strong>
            <form className="discard" action={changeCart}>
              <input type="hidden" name="product" value={productId}/><input type="hidden" name="quantity" value="0"/>
              <button aria-label={'Remove '+title} title="Remove item"><Trash2 size={18}/></button>
            </form>
            {quantity>limit&&<small role="alert">Reduce the quantity or remove this lot to continue.</small>}
          </article>
        })}
        
      </section>
      <aside className="basketSummary">
        <h2 className="receiptHeading"><ShoppingCart size={20}/>Order summary</h2>
        <dl aria-live="polite">
          {quote.savings>0&&<div><dt>Holiday savings included</dt><dd>{money(quote.savings)}</dd></div>}
          <div><dt>Subtotal</dt><dd>{money(quote.subtotal)}</dd></div>
          <div><dt><Truck size={16}/>{visit?'Warehouse pickup':'Standard U.S. shipping'}</dt><dd>{quote.shipping?money(quote.shipping):"Free"}</dd></div>
          {quote.shipping>0&&<div className="freightDetail"><dt>{quote.pallets} {quote.pallets===1?'pallet':'pallets'} × $85</dt><dd>Free at $4,900+</dd></div>}
          <div><dt>Coupon discount</dt><dd>{quote.coupon?.discount?'−':''}{money(quote.coupon?.discount||0)}</dd></div>
        </dl>
        {mismatch&&<p role="alert">Your visit no longer matches your cart. Restore the original lot and quantity or remove the visit.</p>}
        {drawer&&visit&&<a href="/cart">Manage warehouse visit →</a>}
        {drawer&&options.offer&&<a href="/cart">Review your offer →</a>}
        <CartOptions drawer={drawer} options={options} quote={quote} count={lines.length}/>
        <div className="basketTotal">Total <strong>{money(quote.total)}</strong></div>
        {visit&&!mismatch&&<p>Due to reserve your visit <strong>{money(appointmentDue(quote.total))}</strong></p>}
        {ready?<a className="jax-btn" href="/checkout"><LockKeyhole size={17}/>Proceed to checkout</a>:<p>Resolve the issues above to continue.</p>}
      </aside>
    </div>}
  </Container>;
}

export function Checkout({ lines, query, id }) {
  const options = cartOptions(id);
  const quote = cartQuote(lines, options);
  const names=new Intl.DisplayNames(['en'],{type:'region'});
  const regions=countries.getCodes().map(code=>[code,names.of(code)]).sort((a,b)=>a[1].localeCompare(b[1]));
  return <main className="jax-shell purchase">
    <a className="backCart" href="/cart"><ArrowLeft size={16}/>Back to cart</a>
    <h1>Checkout<i>.</i></h1>
      <ShopEvent name="begin_checkout" payload={{currency:'USD',value:(quote.total-quote.shipping)/100,items:lines.map(({item,quantity})=>({item_id:item.id,item_name:item.title,price:item.price/100,quantity}))}}/>
    {query.issue && <p role="alert">{query.issue==='price'?'Your subtotal changed. Please review the updated prices before placing your order.':query.issue==='destination'?'We do not ship to that destination. Please choose another country.':query.issue==='slot'?<>This visit is no longer available. <a href="/cart">Review your cart</a> to update it.</>:'Check your contact details, delivery method and acceptance of the return policy.'}</p>}
    <CheckoutForm regions={regions} hosted={paymentsEnabled()&&!options.offer} offer={!!options.offer}
      visitDue={money(appointmentDue(quote.total-quote.shipping))} pickupBalance={money(Math.floor((quote.total-quote.shipping)/2))}
      shipping={quote.shipping?money(quote.shipping):'Free'} baseTotal={money(quote.total-quote.shipping)} total={money(quote.total)} subtotal={money(quote.subtotal)} savings={quote.savings?money(quote.savings):null}
      coupon={quote.coupon?{code:quote.coupon.code,saved:money(quote.coupon.discount)}:null}>
      <input type="hidden" name="reviewedSubtotal" value={quote.subtotal}/>
      {lines.map(({item,quantity})=><div className="reviewItem" key={item.id}>
        <img src={item.images[0]} alt=""/><div><strong>{item.title}</strong>{item.regularPrice&&<small>Holiday · 15% off</small>}<small>{quantity} × {money(item.price)}</small></div><strong>{money(item.price*quantity)}</strong>
      </div>)}
    </CheckoutForm>
  </main>;
}

const placed=stamp=>new Date(stamp).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'America/Los_Angeles'});

function OrderStatus({status}){
  const tone=['Paid','Fulfilled'].includes(status)?'complete':status==='Cancelled'?'cancelled':'pending';
  return <span className={'orderPill '+tone}>{status}</span>;
}

export function OrderHistory({cartId}){
  const rows=cartId?db().prepare('SELECT id,created,status,items,total FROM orders WHERE cart_id=? ORDER BY created DESC').all(cartId):[];
  const photos=new Map(rows.length?products().map(p=>[p.id,p.images[0]]):[]);
  return <main className="jax-shell customerOrders">
    <a className="orderBack" href="/"><ArrowLeft size={17}/> Home</a>
    <h1>Your orders<span>.</span></h1>
    {rows.length>0&&<p>Open an order to check payment or schedule a warehouse visit.</p>}
    {rows.map(row=>{
      const items=JSON.parse(row.items);
      const photo=photos.get(items[0]?.id);
      return <a className="historyRow" key={row.id} href={'/order-confirmation/'+row.id}>
        {photo?<img src={photo} loading="lazy" alt=""/>:<ShoppingCart size={26}/>}
        <div><small>{placed(row.created)} · #{row.id.slice(0,12).toUpperCase()}</small>
          <h2>{items[0]?.title||'Wholesale order'}{items.length>1?' + '+(items.length-1)+' more':''}</h2></div>
        <OrderStatus status={row.status}/><strong>{money(row.total)}</strong><span className="openReceipt">View order <ArrowRight size={16}/></span>
      </a>
    })}
    {!rows.length&&<section className="noPurchases"><ShoppingCart size={34}/><h2>No orders in this browser</h2><p>Already placed an order? Open this page in the browser you used at checkout.</p><a className="jax-btn" href="/products">Shop inventory <ArrowRight size={16}/></a></section>}
    <a className="orderBack" href="/contact-us">Need help finding an order? Contact sales <ArrowRight size={16}/></a>
  </main>
}

export function Confirmation({ order, query }) {
  const customer=JSON.parse(order.customer);
  const shipping=Number(customer.shippingCents||0);
  const paid=['Paid','Fulfilled'].includes(order.status);
  const context=db().prepare('SELECT * FROM order_options WHERE order_id=?').get(order.id);
  const delivery={warehouse_pickup:'Warehouse pickup',freight_review:'Standard freight',export_coordination:'Export coordination'}[context?.delivery];
  const catalog=new Map(products().map(p=>[p.id,p]));
  return <main className="jax-shell customerOrders">
    {paid && <ShopEvent name="purchase" payload={{transaction_id:order.id.slice(0,12),currency:'USD',shipping:shipping/100,value:(order.total-shipping)/100,items:JSON.parse(order.items).map(item=>({item_id:item.id,item_name:item.title,price:item.price/100,quantity:item.quantity}))}}/>}
    <a className="orderBack" href="/orders"><ArrowLeft size={17}/> All orders</a>
    <div className="orderHead"><h1>{order.status==='Cancelled'?'Order cancelled':'Order received'}<span>.</span></h1><OrderStatus status={order.status}/></div>
    <p>Order <strong>#{order.id.slice(0,12).toUpperCase()}</strong> · {placed(order.created)}</p>
    <div className="orderSplit">
      <section className="receiptSheet">
        <h2>Order summary</h2>
        {JSON.parse(order.items).map(line=>{
          const product=catalog.get(line.id);
          return <div className="receiptItem" key={line.id}>
            {product?.images[0]&&<img src={product.images[0]} alt=""/>}
            <div><strong>{line.title}</strong>{line.regularPrice&&<small>Holiday · 15% off</small>}<small>{line.quantity} × {money(line.price)}</small></div>
            <strong>{money(line.price*line.quantity)}</strong>
          </div>
        })}
        {holidaySavings(JSON.parse(order.items))>0&&<div className="costLine"><span>Holiday savings included</span>{money(holidaySavings(JSON.parse(order.items)))}</div>}
        {context&&<div className="costLine"><span>Subtotal</span>{money(context.subtotal)}</div>}
        {delivery&&<div className="costLine"><span>{delivery}</span>{delivery==='Export coordination'?'For review':shipping?money(shipping):'Free'}</div>}
        {context?.discount>0&&<div className="costLine"><span>Coupon · {context.coupon}</span>−{money(context.discount)}</div>}
        <div className="costLine receiptTotal"><strong>Total</strong><strong>{money(order.total)}</strong></div>
        <h2 className="receiptHeading"><LockKeyhole size={19}/>Payment</h2>
        <OrderCommerce id={order.id} buyer issue={query.payment === "review"} />
        <a className="orderBack" href="/products">Continue shopping <ArrowRight size={16}/></a>
      </section>
      <VisitCalendar order={order} query={query}/>
    </div>
  </main>;
}

export function Login({ query }) {
  return <main className="desk loginDesk"><section><img src="/brand/outlet-logo-transparent.png" width="180" alt="Outlet Wholesale Distributors"/><h1>Admin sign in</h1>
    {(process.env.ADMIN_PASSWORD?.length ?? 0) < 16 && <p className="notice">An administrator password must be configured on the server.</p>}
    {query.issue && <p className="notice" role="alert">{query.issue === 'limit' ? 'Too many attempts. Try again later.' : 'Sign-in failed.'}</p>}
    <form action={login} className="form"><label>Administrator email (leave blank for owner)<input name="email" type="email" autoComplete="username" /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label><button className="jax-btn">Sign in</button></form><a href="/">Return to store</a></section>
  </main>;
}

export function Admin({ section, id, query }) {
  let content;
  const list = ['dashboard','products'].includes(section) ? products(false) : [];
  switch (section) {
    case 'dashboard':
      content = <Overview list={list} query={query}/>;
      break;
    case 'products':
      content = !id ? <Inventory list={list} query={query}/> : <ProductAdmin list={list} id={id} query={query} />;
      break;
    case 'blog':
      content = !id ? <Library query={query}/> : <BlogAdmin id={id} query={query} />;
      break;
    case 'orders': {
      const order = id && db().prepare('SELECT * FROM orders WHERE id=?').get(id);
      if (id && !order) notFound();
      if (order) {
        const customer = JSON.parse(order.customer);
        const payment = db().prepare('SELECT * FROM payments WHERE order_id = ?').get(id);
        const visit = db().prepare('SELECT * FROM appointments WHERE order_id = ?').get(id);
        const statuses = [];
        if(order.status==='Deposit paid') statuses.push('Collect balance');
        if (order.status === 'Paid') statuses.push('Fulfilled');
        if (['Pending review', 'Confirmed'].includes(order.status)) {
          if (payment?.provider === 'MANUAL' && payment.status === 'Pending' && (!visit || ['Awaiting payment','Confirmed','Expired','Cancelled','Cash requested'].includes(visitStatus(visit)))) statuses.push(payment.amount<order.total?'Record deposit':'Paid');
          if (!['Paid', 'Creating', 'Open', 'Review'].includes(payment?.status)) statuses.push('Cancelled');
        }
        const context=db().prepare('SELECT * FROM order_options WHERE order_id=?').get(id);
        const items=JSON.parse(order.items);
        const address=c=>[c.address,c.city,c.state,c.postalCode,c.country].filter(Boolean).join(', ');
        const contact=c=><><strong>{c.name}</strong><div>{c.company}</div><a href={'mailto:'+c.email}>{c.email}</a><div><a href={'tel:'+c.phone}>{c.phone}</a></div><p>{address(c)}</p></>;
        const delivery={warehouse_pickup:'Warehouse pickup',freight_review:'Standard freight',export_coordination:'Export coordination'}[context?.delivery];
        content = <><a href="/admin/orders">← All orders</a><h1>Order {order.id.slice(0, 12).toUpperCase()}</h1>
          <p>{new Date(order.created).toLocaleString('en-US',{timeZone:'America/Los_Angeles'})} Pacific · {order.status}</p>
          <div className="orderFacts">
            <section><h2>Customer</h2>{contact(customer)}</section>
            <section><h2>Billing</h2>{customer.billing?contact(customer.billing):customer.billingSame?'Same as customer':'No separate address provided'}</section>
          </div>
          <h2>{delivery||'Delivery'}</h2>{customer.notes&&<p>Notes · {customer.notes}</p>}
          {items.map(item => <div className="line" key={item.id}><div><strong>{item.title}</strong>{item.regularPrice&&<small> · Holiday 15% off</small>}<div>{item.quantity} × {money(item.price)}</div></div><strong>{money(item.price * item.quantity)}</strong></div>)}
          {context&&<p>Subtotal · {money(context.subtotal)}</p>}
          <OrderCommerce id={id} />
          <p><strong>Order total · {money(order.total)}</strong></p>
          {payment?.paid_at&&<p>Payment recorded {new Date(payment.paid_at).toLocaleString('en-US',{timeZone:'America/Los_Angeles'})} Pacific · Balance {money(db().prepare('SELECT 1 FROM pickup_balances WHERE order_id=?').get(id)?0:order.total-payment.amount)}</p>}
          {payment?.transaction_ref&&<p>Transaction · {payment.transaction_ref}</p>}
          {statuses.length > 0 && <OrderUpdate key={id+order.status} id={id} current={order.status} statuses={statuses}/>}
        </>;
      } else content = <Orders query={query}/>;
      break;
    }
    case 'coupons':
      content = <CouponAdmin id={id} query={query} />;
      break;
    case 'appointments':
      content = <AppointmentsAdmin query={query}/>;
      break;
    case 'email':
      content = <EmailAdmin query={query}/>;
      break;
    case 'messages':
    case 'chat':
      content = <Messages query={query} />;
      break;
    case 'admins':
      content = <Accounts query={query} />;
      break;
    default:
      notFound();
  }
  return <Desk section={section} id={id} signout={logout}>{content}</Desk>;
}
















