'use client';

import {useEffect, useRef, useState} from 'react';
import {usePathname} from 'next/navigation';

const consentKey = 'owd:analytics';
const id = process.env.NEXT_PUBLIC_GA4_ID;
const configured = /^G-[A-Z0-9]+$/.test(id || '');
const page = () => location.origin + location.pathname.replace(/\/order-confirmation\/.*/, '/order-confirmation');
let currentEvent;
function optedIn() {
  try { return configured && localStorage.getItem(consentKey)==='yes'; }
  catch { return false; }
}
export function trackShop(name, payload) {
  if (!optedIn() || !window.gtag) return;
  window.gtag('event', name, {...payload, page_location:page(), page_referrer:''});
}
export function ShopEvent({name, payload}) {
  useEffect(()=>{
    if(!configured)return;
    const send = () => {
      if(!optedIn() || !window.gtag)return;
      if(name==='purchase'){
        const key='owd:purchase:'+payload.transaction_id;
        if(localStorage.getItem(key))return;
        localStorage.setItem(key,'1');
      }
      trackShop(name,payload);
    };
    currentEvent=send;
    send();
    return ()=>{if(currentEvent===send)currentEvent=undefined};
  },[name,payload]);
  return null;
}
export function AnalyticsSettings(){
  const pathname=usePathname();
  const [enabled,setEnabled]=useState(false);
  const [show,setShow]=useState(false);
  const last=useRef(null);
  useEffect(()=>setEnabled(optedIn()),[]);
  useEffect(()=>{
    if(/^\/(admin|login)(\/|$)/.test(pathname)||!enabled||!optedIn()||last.current===pathname)return;
    last.current=pathname;
    if(!window.gtag){
      window.dataLayer=window.dataLayer||[];
      window.gtag=function(){window.dataLayer.push(arguments)};
      window.gtag('js',new Date());
      window.gtag('config',id,{send_page_view:false,page_location:page(),page_referrer:'',allow_google_signals:false,allow_ad_personalization_signals:false});
      const tag=document.createElement('script');
      tag.async=true;
      tag.src='https://www.googletagmanager.com/gtag/js?id='+id;
      document.head.append(tag);
      currentEvent?.();
    }
    trackShop('page_view',{});
  },[pathname,enabled]);
  if(!configured||/^\/(admin|login)(\/|$)/.test(pathname))return null;
  function select(value){
    localStorage.setItem(consentKey,value?'yes':'no');
    setEnabled(value);
    setShow(false);
    if(!value && window.gtag){window['ga-disable-'+id]=true;location.reload()}
  }
  return <div className="measurementChoice">
    <button onClick={()=>setShow(!show)} aria-expanded={show}>Analytics settings</button>
    {show && <div><p>Allow Google Analytics to measure visits and shopping activity using cookies? Analytics is currently {enabled?'on':'off'}.</p>
    <button onClick={()=>select(true)}>Allow</button> <button onClick={()=>select(false)}>Decline</button></div>}
  </div>
}
