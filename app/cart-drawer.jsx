'use client';

import {useEffect,useRef,useState,useTransition} from 'react';
import {createPortal} from 'react-dom';
import {ShoppingCart,X,ArrowRight,ArrowLeft,Expand,Shrink,CheckCircle2} from 'lucide-react';
import {changeCart} from './actions';
import {chooseCoupon} from './commerce-actions';
import './drawer.css';

const notices={
  added:'Added to your cart.',
  stock:'Check the available quantity. The cart was not updated.',
  coupon:'That coupon is unavailable for this cart.',
  error:'Unable to update the cart. Check your connection and try again.'
};

export default function CartDrawer({count,children}){
  const dialog=useRef(null);
  const [expanded,setExpanded]=useState(false);
  const [open,setOpen]=useState(false);
  const [notice,setNotice]=useState('');
  const [pending,start]=useTransition();
  useEffect(()=>{
    function show(event){setNotice(event.detail);setOpen(true)}
    window.addEventListener('owd:cart',show);
    return ()=>window.removeEventListener('owd:cart',show);
  },[]);
  useEffect(()=>{if(open)dialog.current.showModal()},[open]);
  function submit(event){
    event.preventDefault();
    if(pending)return;
    const form=event.target;
    const coupon=form.classList.contains('couponEntry');
    const data=new FormData(form,event.nativeEvent.submitter);
    data.set('surface','drawer');
    setNotice('');
    start(async()=>{
      try{
        const result=await (coupon?chooseCoupon:changeCart)(data);
        if(!result.ok)setNotice(coupon?'coupon':'stock');
      }catch{setNotice('error')}
    });
  }
  const close=()=>dialog.current?.close();
  return <>
    <a href="/cart" className="jax-btn" aria-haspopup="dialog" onClick={event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();setNotice('');setOpen(true)
    }}><ShoppingCart size={18}/> Cart ({count})</a>
    {open&&createPortal(<dialog ref={dialog} className="cartDrawer" data-expanded={expanded} aria-labelledby="drawerTitle"
      onClose={()=>{setExpanded(false);setOpen(false)}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
      <div className="drawerFrame">
        <button className="drawerContinue" onClick={close}><ArrowLeft size={17}/>Continue shopping</button>
        <div className="drawerTop">
          <ShoppingCart size={23}/><h2 id="drawerTitle">Your cart</h2><span aria-live="polite">{count}</span>
          <button onClick={close} aria-label="Close cart"><X size={22}/></button>
        </div>
        {notice&&<div className="drawerNote" role={notice==='added'?'status':'alert'}>{notice==='added'&&<CheckCircle2 size={17}/>}{notices[notice]}</div>}
        <div className="drawerScroll" onSubmit={submit} aria-busy={pending} inert={pending}>{children}</div>
        <div className="drawerBottom">
          <button className="drawerResize" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
            {expanded?<><Shrink size={17}/>Compact cart</>:<><Expand size={17}/>View full cart</>}
          </button>
          <a href="/cart">View full cart <ArrowRight size={16}/></a>
        </div>
      </div>
    </dialog>,document.body)}
  </>
}



