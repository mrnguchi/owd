'use client';

import {useRef,useState,useTransition,useId,useEffect} from 'react';
import {createPortal} from 'react-dom';
import {ShoppingCart} from 'lucide-react';
import {trackShop} from './analytics';
import {changeCart} from './actions';

export default function CartPrompt({product,title,price,max,threshold,percent,eligible}){
  const id=useId();
  const [amount,setAmount]=useState(null);
  const [pending,start]=useTransition();
  const lock=useRef(false);
  const dialog=useRef(null);
  useEffect(()=>{if(amount)dialog.current?.showModal()},[amount]);
  function review(event){
    event.preventDefault();
    if(!lock.current)setAmount(new FormData(event.currentTarget).get('quantity'));
  }
  function agree(){
    if(lock.current || !amount)return;
    lock.current=true;
    const data=new FormData();
    data.set('product',product);
    data.set('quantity',amount);
    data.set('mode','add');
    data.set('surface','drawer');
    start(async()=>{
      try{
        const {ok}=await changeCart(data);
        if(ok)trackShop('add_to_cart',{currency:'USD',value:price*Number(amount)/100,items:[{item_id:product,item_name:title,quantity:Number(amount),price:price/100}]});
        dialog.current?.close();
        window.dispatchEvent(new CustomEvent('owd:cart',{detail:ok?'added':'stock'}));
      }catch{
        dialog.current?.close();
        window.dispatchEvent(new CustomEvent('owd:cart',{detail:'error'}));
      }
      finally{lock.current=false}
    });
  }
  return <>
    <form onSubmit={review} className={max?'controls':undefined}>
      {max?<label>Quantity<input name="quantity" type="number" min="1" max={max} defaultValue="1" required/></label>:<input type="hidden" name="quantity" value="1"/>}
      <button type="submit" className="jax-card-add" disabled={pending}><ShoppingCart size={17}/> Add to cart</button>
    </form>
    {amount && createPortal(<dialog className="cartReview" aria-labelledby={id} ref={dialog}
      onCancel={e=>{if(lock.current)e.preventDefault()}} onClose={()=>setAmount(null)}>
      <p className="kicker">Before you add to cart</p>
      <h2 id={id}>Warehouse visits and payment</h2>
      <p className="reviewLot">{title} × {amount}</p>
      <ul>
        <li><strong>Standard orders</strong> require full payment. Your order stays pending until payment is confirmed.</li>
        <li><strong>Eligible pickup inspections</strong> require full payment on orders under {threshold}. For orders of {threshold} or more, {percent}% is due before the visit. This payment counts toward your total.</li>
        <li>Book on your confirmation page after placing an order. Cash visits require staff approval and full payment on arrival. Other unpaid slots are held for two hours. No walk-ins.</li>
      </ul>
      {!eligible && <p><strong>This lot requires full payment.</strong></p>}
      <p>See our <a href="/return-refund" target="_blank" rel="noopener">returns and refund policy</a> for refund details.</p>
      <div className="reviewButtons">
        <button type="button" disabled={pending} onClick={()=>dialog.current.close()}>Cancel</button>
        <button type="button" className="jax-btn" disabled={pending} onClick={agree}>{pending?'Adding…':'I agree'}</button>
      </div>
    </dialog>,document.body)}
  </>;
}


