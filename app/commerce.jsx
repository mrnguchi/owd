import { ShopEvent } from './analytics';
import { cartLines, db, money, products } from '../lib/db.mjs';
import { changeCart, login, logout, updateOrder } from './actions';
import CheckoutForm from './checkout-form';
import { paymentsEnabled } from '../lib/paymegate.mjs';
import countries from 'country-list';
import './checkout.css';
import { notFound } from 'next/navigation';

import { cartOptions, cartQuote } from '../lib/coupons.mjs';
import { ArrowRight, ArrowLeft, ShoppingCart, LockKeyhole, CheckCircle2, Trash2, Truck, Minus, Plus } from 'lucide-react';
import './basket.css';
import { appointmentDue, visitMinimum, visitStatus } from '../lib/appointments.mjs';
import { AppointmentsAdmin, CartOptions, CouponAdmin, EmailAdmin, OrderCommerce } from './commerce-controls';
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
              <small>{item.inventory} available</small></span></a>:<strong>{title}</strong>}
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
        <h2>Order summary</h2>
        <dl aria-live="polite">
          <div><dt>Subtotal</dt><dd>{money(quote.subtotal)}</dd></div>
          <div><dt><Truck size={16}/>{visit?'Warehouse pickup':'Standard U.S. shipping'}</dt><dd>{quote.shipping?money(quote.shipping):"Free"}</dd></div>
          {quote.shipping>0&&<div className="freightDetail"><dt>{quote.pallets} {quote.pallets===1?'pallet':'pallets'} × $90</dt><dd>Free over $5,000</dd></div>}
          <div><dt>Discount</dt><dd>{quote.coupon?.discount?'−':''}{money(quote.coupon?.discount||0)}</dd></div>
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
    {query.issue && <p role="alert">{query.issue==='destination'?'We do not ship to that destination. Please choose another country.':query.issue==='slot'?<>This visit is no longer available. <a href="/cart">Review your cart</a> to update it.</>:'Check your contact details, delivery method and acceptance of the return policy.'}</p>}
    <CheckoutForm regions={regions} hosted={paymentsEnabled()&&!options.offer} offer={!!options.offer}
      visit={options.visit?{date:options.visit.date,time:options.visit.time,due:money(appointmentDue(quote.total))}:null}
      shipping={quote.shipping?money(quote.shipping):'Free'} baseTotal={money(quote.total-quote.shipping)} total={money(quote.total)} subtotal={money(quote.subtotal)}
      coupon={quote.coupon?{code:quote.coupon.code,saved:money(quote.coupon.discount)}:null}>
      {lines.map(({item,quantity})=><div className="reviewItem" key={item.id}>
        <img src={item.images[0]} alt=""/><div><strong>{item.title}</strong><small>{quantity} × {money(item.price)}</small></div><strong>{money(item.price*quantity)}</strong>
      </div>)}
    </CheckoutForm>
  </main>;
}

export function Confirmation({ order, query }) {
  const shipping=Number(JSON.parse(order.customer).shippingCents||0);
  const paid=['Paid','Fulfilled'].includes(order.status);
  return <main className="jax-shell page-content"><h1>Order received</h1>
    {paid && <ShopEvent name="purchase" payload={{transaction_id:order.id.slice(0,12),currency:'USD',shipping:shipping/100,value:(order.total-shipping)/100,items:JSON.parse(order.items).map(item=>({item_id:item.id,item_name:item.title,price:item.price/100,quantity:item.quantity}))}}/>}<p>Order reference <strong>{order.id.slice(0, 12).toUpperCase()}</strong></p>
    <p>Status: {order.status}</p><p>Total {money(order.total)}.</p><OrderCommerce id={order.id} buyer issue={query.payment === "review"} />
    <a href="/products">Continue browsing</a></main>;
}

export function Login({ query }) {
  return <main className="jax-shell page-content"><h1>Admin sign in</h1>
    {(process.env.ADMIN_PASSWORD?.length ?? 0) < 16 && <p className="notice">An administrator password must be configured on the server.</p>}
    {query.issue && <p className="notice" role="alert">{query.issue === 'limit' ? 'Too many attempts. Try again later.' : 'Sign-in failed.'}</p>}
    <form action={login} className="form"><label>Administrator email<input name="email" type="email" autoComplete="username" /></label><label>Password<input name="password" type="password" autoComplete="current-password" required /></label><button className="jax-btn">Sign in</button></form>
  </main>;
}

export function Admin({ section, id, query }) {
  let content;
  const list = products(false);
  switch (section) {
    case 'dashboard':
      content = <><h1>Dashboard</h1><p>{list.length} products</p><p>{db().prepare('SELECT COUNT(*) AS count FROM orders').get().count} orders</p><p>{db().prepare('SELECT COUNT(*) AS count FROM messages').get().count} messages</p></>;
      break;
    case 'products':
      content = <ProductAdmin list={list} id={id} query={query} />;
      break;
    case 'blog':
      content = <BlogAdmin id={id} query={query} />;
      break;
    case 'orders': {
      const orders = db().prepare('SELECT * FROM orders ORDER BY created DESC').all();
      const order = id && orders.find(entry => entry.id === id);
      if (id && !order) notFound();
      if (order) {
        const customer = JSON.parse(order.customer);
        const payment = db().prepare('SELECT * FROM payments WHERE order_id = ?').get(id);
        const visit = db().prepare('SELECT * FROM appointments WHERE order_id = ?').get(id);
        const statuses = [];
        if (order.status === 'Paid') statuses.push('Fulfilled');
        if (['Pending review', 'Confirmed'].includes(order.status)) {
          if (payment?.provider === 'MANUAL' && payment.status === 'Pending' && (!visit || visitStatus(visit) === 'Awaiting payment')) statuses.push('Paid');
          if (!['Paid', 'Creating', 'Open', 'Review'].includes(payment?.status)) statuses.push('Cancelled');
        }
        content = <><h1>Order {order.id.slice(0, 12).toUpperCase()}</h1><p>{customer.name} · {customer.email} · {customer.phone}</p><p>{customer.address}, {customer.city}, {customer.state} {customer.postalCode}</p>{customer.billing&&<p>Billing · {Object.values(customer.billing).filter(Boolean).join(' · ')}</p>}{customer.notes && <p>{customer.notes}</p>}
          {JSON.parse(order.items).map(item => <div className="line" key={item.id}><span>{item.quantity} × {item.title}</span><span>{money(item.price * item.quantity)}</span></div>)}
          <p><strong>{money(order.total)}</strong> · {order.status}</p><OrderCommerce id={id} />
          {statuses.length > 0 && <form className="form" action={updateOrder}>
            <input type="hidden" name="id" value={id} /><label>Status<select name="status" defaultValue={order.status}>{[order.status, ...statuses].map(status => <option key={status}>{status}</option>)}</select></label><button className="jax-btn">Update status</button>
          </form>}
        </>;
      } else content = <><h1>Orders</h1>{orders.length ? orders.map(entry => <div className="line" key={entry.id}><a href={'/admin/orders/' + entry.id}>{entry.id.slice(0, 12).toUpperCase()}</a><span>{entry.status} · {money(entry.total)}</span></div>) : <p>No orders yet.</p>}</>;
      break;
    }
    case 'coupons':
      content = <CouponAdmin id={id} query={query} />;
      break;
    case 'appointments':
      content = <AppointmentsAdmin />;
      break;
    case 'email':
      content = <EmailAdmin />;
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
  return <main className="jax-shell page-content"><nav className="subnav" aria-label="Administration"><a href="/admin/dashboard">Dashboard</a><a href="/admin/products">Products</a><a href="/admin/orders">Orders</a><a href="/admin/messages">Messages</a><a href="/admin/coupons">Coupons</a><a href="/admin/appointments">Appointments</a><a href="/admin/email">Email</a><a href="/admin/blog">Blog</a><a href="/admin/admins">Administrators</a><form action={logout}><button>Sign out</button></form></nav>{content}</main>;
}
















