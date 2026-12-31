'use client';

import {useState,useRef,useEffect} from 'react';
import {MessageCircleMore, LoaderCircle} from 'lucide-react';

const widget='6b364c8ce0f3ef431ce74cd6/1kb61m22u';
const direct='https://tawk.to/chat/'+widget+'?layout=modern';

export default function LiveChat(){
  const [status,setStatus]=useState('idle');
  const timer=useRef();
  const launcher=useRef();
  useEffect(()=>()=>{clearTimeout(timer.current);window.Tawk_API?.hideWidget?.()},[]);
  function open(){
    if(/^\/(order-confirmation|orders|checkout)(\/|$)/.test(window.location.pathname)){
      window.open(direct,'_blank','noopener,noreferrer');
      return;
    }
    const api=window.Tawk_API ||= {};
    function ready(){
      clearTimeout(timer.current);
      if(!launcher.current)return;
      api.showWidget();
      api.maximize();
      setStatus('open');
    }
    api.onChatMinimized=()=>{
      api.hideWidget();
      setStatus('idle');
      requestAnimationFrame(()=>launcher.current?.focus({preventScroll:true}));
    };
    if(api.maximize)return ready();
    setStatus('loading');
    const failed=()=>{clearTimeout(timer.current);setStatus('failed')};
    timer.current=setTimeout(failed,15000);
    api.onLoad=ready;
    api.onChatMaximized=()=>setStatus('open');
    window.Tawk_LoadStart=new Date();
    const script=document.createElement('script');
    script.async=true;
    script.src='https://embed.tawk.to/'+widget;
    script.referrerPolicy='origin';

    script.onerror=failed;
    document.head.appendChild(script);
  }
  return <>
    <button ref={launcher} type="button" data-chat={status} className="floatingChat liveLauncher" aria-label="Live chat" title="Live chat"
      disabled={status==='loading'} onClick={status==='failed'?()=>window.open(direct,'_blank','noopener,noreferrer'):open}>
      {status==='loading'?<LoaderCircle size={26}/>:<MessageCircleMore size={29}/>}
    </button>
    {status==='failed'&&<div role="status" className="chatFallback">Chat couldn’t load. <a href={direct} target="_blank" rel="noreferrer">Open separately</a> or <a href="/contact-us">contact us</a>.</div>}
  </>;
}
