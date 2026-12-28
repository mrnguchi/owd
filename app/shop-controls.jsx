'use client';

import * as Select from '@radix-ui/react-select';
import {Check, ChevronDown, ArrowDownUp} from 'lucide-react';
import Pager from './Pager';
import { useState, useRef } from 'react';
import { ArrowRight, ZoomIn, Menu, X } from 'lucide-react';

export function Departments({ entries }) {
  const [open, setOpen] = useState(false);
  return <div className="departments" onKeyDown={event => { if (event.key === 'Escape') setOpen(false); }}>
    <button type="button" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
    {open && <><button className="scrim" aria-label="Close categories" onClick={() => setOpen(false)} />
      <div className="drawer"><a href="/products">All inventory</a>{entries.map(([slug, name]) => <a key={slug} href={'/category/' + slug}>{name}</a>)}</div></>}
  </div>;
}

export function Showcase({ slides }) {
  const [index, setIndex] = useState(0);
  const touch = useRef(0);
  const slide = slides[index];
  if (!slide) return null;
  return <div className="showcase" aria-label="Featured lots">
    <a className="displayPhoto" data-shape={slide.shape} href={slide.href}
      onTouchStart={event => { touch.current = event.touches[0].clientX; }}
      onTouchEnd={event => {
        const distance = touch.current - event.changedTouches[0].clientX;
        if (Math.abs(distance) > 60) setIndex((index + Math.sign(distance) + slides.length) % slides.length);
      }}>
      <span><img key={slide.photo} src={slide.photo} alt={slide.title} fetchPriority="high" /></span>
    </a>
    <div className="slideFoot">
      <Pager page={index+1} total={slides.length} label="lot" loop onPage={page => setIndex(page-1)}/>
      <a href={slide.href}>{slide.title} <ArrowRight size={17}/></a>
    </div>  </div>;
}


export function Picker({name,label,value,options,onChange,icon,required=false}){
 const [choice,setChoice]=useState(value);
 const field=useRef(null);
 const sorting=name==='sort';
 const current=options.some(([key])=>key===choice)?choice:'';
 function choose(key){
   const next=key==='__all'?'':key;
   setChoice(next);
   onChange?.(next);
   if(sorting){
     field.current.value=next;
     field.current.form.requestSubmit();
   }
 }
 return <section className="picker">
   {!sorting&&<span>{label}{required&&<b aria-hidden="true"> *</b>}</span>}
   <input ref={field} type="hidden" name={name} value={current} readOnly/>
   <Select.Root value={current||'__all'} onValueChange={choose}>
    <Select.Trigger className="pickTrigger" aria-label={label} aria-required={required}>
      {icon}
      {sorting&&<ArrowDownUp size={15}/>}<Select.Value/><Select.Icon asChild><ChevronDown size={16}/></Select.Icon>
    </Select.Trigger>
    <Select.Portal><Select.Content className="pickMenu" position="popper" align={sorting?'end':'start'} sideOffset={6} collisionPadding={12}>
      <Select.Viewport>{options.map(([key,title])=><Select.Item className="pickOption" key={key} value={key||'__all'}>
       <Select.ItemText>{title}</Select.ItemText><Select.ItemIndicator><Check size={16}/></Select.ItemIndicator>
      </Select.Item>)}</Select.Viewport>
    </Select.Content></Select.Portal>
   </Select.Root>
 </section>
}
export function Sort({value}){
 return <Picker name="sort" label="Sort lots" value={value} options={[['','Featured'],['newest','Newest'],['price_asc','Lowest price'],['price_desc','Highest price'],['name','Name']]}/>
}
export function Gallery({images,title}){
 const [index,set]=useState(0), modal=useRef(null), start=useRef(0), strip=useRef(null);
 function select(i){
   const next=(i+images.length)%images.length;
   set(next);
   const rail=strip.current;
   if(rail)rail.scrollLeft=rail.children[next].offsetLeft-rail.clientWidth/2+42;
 }
 const pager=<Pager loop page={index+1} total={images.length} label="photo" onPage={n=>select(n-1)}/>;
 const photo=<img fetchPriority="high" decoding="async" src={images[index]} alt={title+' — photo '+(index+1)}/>;
 return <div className="lotPhotos" onKeyDown={e=>{if(e.key==='ArrowLeft')select(index-1);if(e.key==='ArrowRight')select(index+1)}} onTouchStart={e=>start.current=e.touches[0].clientX} onTouchEnd={e=>{const dx=start.current-e.changedTouches[0].clientX;if(Math.abs(dx)>55)select(index+Math.sign(dx))}}>
 <button className="enlarge" onClick={()=>modal.current.showModal()}>{photo}<span><ZoomIn size={19}/> Enlarge</span></button>
 {images.length>1&&<><div className="film" ref={strip}>{images.map((src,i)=><button key={i} aria-label={'View photo '+(i+1)} aria-pressed={index===i} onClick={()=>select(i)}><img alt="" width="80" height="80" loading="lazy" decoding="async" src={src}/></button>)}</div>{pager}</>}
 <dialog aria-label={title} className="photoDialog" ref={modal}><button aria-label="Close gallery" onClick={()=>modal.current.close()}><X/></button>{photo}{pager}</dialog>
 </div>
}






