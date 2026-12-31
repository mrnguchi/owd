'use client';

import {useRef,useState,useEffect} from 'react';
import {useFormStatus} from 'react-dom';
import {CalendarDays,ChevronDown,ChevronLeft,ChevronRight,Clock3,ArrowRight} from 'lucide-react';
import {chooseSlot} from './commerce-actions';

const format=(key,options)=>new Date(key+'T12:00:00Z').toLocaleDateString('en-US',{...options,timeZone:'UTC'});
const label=key=>format(key,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
function Submit({paid,chosen}){
  const {pending}=useFormStatus();
  return <button className="jax-btn" disabled={!chosen||pending}>{pending?'Checking availability…':paid?'Confirm appointment':'Request appointment'}<ArrowRight size={17}/></button>;
}

export default function VisitPicker({days,id,paid,issue,cash}){
  const [date,setDate]=useState('');
  const [time,setTime]=useState('');
  const [open,setOpen]=useState(false);
  const [month,setMonth]=useState(0);
  const root=useRef(null), trigger=useRef(null);
  const months=[...new Set(Object.keys(days).map(d=>d.slice(0,7)))];
  const first=months[month]+'-01';
  const start=new Date(first+'T12:00:00Z');
  const length=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate();
  useEffect(()=>{
    if(!open)return;
    function dismiss(e){if(!root.current?.contains(e.target))setOpen(false)}
    document.addEventListener('pointerdown',dismiss);
    return ()=>document.removeEventListener('pointerdown',dismiss);
  },[open]);
  function close(){setOpen(false);trigger.current.focus()}
  return <section className="booking" id="appointment">
    <div className="calendarHead"><img src="/brand/visit-calendar.png" width="54" height="54" alt=""/><div><h2>Schedule a warehouse visit</h2>
      <p><Clock3 size={15}/> 50 minutes · Pacific time</p></div></div>
    <p>Choose a weekday at least 45 hours in advance.</p>
    {issue&&<p role="alert">That time is no longer available. Please choose another slot.</p>}
    {!months.length?<p>No openings are available. <a href="/contact-us">Contact sales</a></p>:
    <form action={chooseSlot}>
      <input type="hidden" name="id" value={id}/><input type="hidden" name="date" value={date}/>
      <div ref={root} onKeyDown={e=>{if(e.key==='Escape')close()}} onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}>
        <b>Visit date</b>
        <button ref={trigger} type="button" className="dateTrigger" aria-expanded={open} aria-controls="dateMenu" onClick={()=>setOpen(!open)}>
          <CalendarDays size={19}/>{date?label(date):'Select a date'}<ChevronDown size={18}/>
        </button>
        {open&&<div id="dateMenu" role="group" aria-label="Visit calendar">
          <div className="calendarHead"><button type="button" aria-label="Previous month" disabled={!month} onClick={()=>setMonth(month-1)}><ChevronLeft/></button>
            <b aria-live="polite">{format(first,{month:'long',year:'numeric'})}</b>
            <button type="button" aria-label="Next month" disabled={month===months.length-1} onClick={()=>setMonth(month+1)}><ChevronRight/></button></div>
          <div className="monthDays">
            {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d=><small key={d}>{d}</small>)}
            {Array.from({length},(_,i)=>{
              const key=months[month]+'-'+String(i+1).padStart(2,'0');
              return <button type="button" key={key} style={i?undefined:{gridColumnStart:start.getUTCDay()+1}} disabled={!days[key]} aria-pressed={key===date} aria-label={label(key)}
                onClick={()=>{setDate(key);setTime('');close()}}>{i+1}</button>
            })}
          </div>
          <small>Only available dates can be selected.</small>
        </div>}
      </div>
      {days[date]&&<fieldset key={date}><legend>Available times <small>· PT</small></legend>
        {days[date].map(value=>{
          const [hour,min]=value.split(':');
          return <label key={value}><input type="radio" name="time" value={value} required checked={value===time} onChange={()=>setTime(value)}/>{Number(hour)%12||12}:{min} {Number(hour)>=12?'PM':'AM'}</label>
        })}
      </fieldset>}
      {cash?<p>We’ll hold your time for 24 hours for staff review. Wait for approval before traveling and bring the full amount in cash.</p>:!paid&&<p className="holdInfo">We’ll hold your time for two hours while payment is pending. Wait for confirmation before traveling.</p>}
      {days[date]&&<Submit paid={paid} chosen={!!time}/>}
    </form>}
  </section>
}
