"use client";

import { useRef, useState } from "react";
import { ArrowRight, ChevronDown, Check } from "lucide-react";
import Pager from "./Pager";

const slides = [
  ["tools-hardware", "Power tools", "Pallet of boxed DeWalt and Milwaukee power tools", "/uploads/owd-catalog/746c006ea6b0ead1e8fc9d.webp"],
  ["shoes", "Shoes", "Assorted Nike sneakers arranged in rows", "/uploads/owd-catalog/2b3a9e6790e313acef2af8.webp"],
  ["clothing", "Clothing", "Crewneck sweatshirts in peach, mint and black", "/uploads/owd-catalog/0995beef8e0f07ec6f43ff.webp"],
  ["truckload", "Truckloads", "Rows of tall, shrink-wrapped merchandise pallets along a warehouse aisle", "/uploads/owd-catalog/317e6e4b1ad3eb51ddce5c.webp"]
];

export function InventorySlides({ category }) {
  const [index, setIndex] = useState(() => Math.max(0, slides.findIndex(s => s[0] === category)));
  const start = useRef(null);
  const [slug, title, alt, src] = slides[index];
  function move(step) {
    setIndex(current => (current + step + slides.length) % slides.length);
  }
  return <section className="catalogShot" aria-label="Featured departments" aria-roledescription="carousel"
    onKeyDown={event => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        move(event.key === 'ArrowRight' ? 1 : -1);
      }
    }}>
    <div className="catalogFrame"
      onTouchStart={e => { start.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        if (start.current === null) return;
        const dx = start.current - e.changedTouches[0].clientX;
        if (Math.abs(dx) > 50) move(Math.sign(dx));
        start.current = null;
      }}>
      <img key={src} src={src} alt={alt} fetchPriority="high" />
    </div>
    <div className="catalogControls">
      <Pager page={index+1} total={slides.length} label="department slide" loop onPage={page=>setIndex(page-1)}/>
      <a href={'/category/'+slug+'#lots'} aria-live="polite">{title} <ArrowRight size={16}/></a>
    </div>
  </section>;
}

export function DepartmentChecks({ entries, selected }) {
  const limit = 6;
  const [expanded, setExpanded] = useState(false);
  const [choices, setChoices] = useState(selected);
  const extra = entries.slice(limit).filter(([slug]) => !choices.includes(slug)).length;
  return <fieldset className="departmentChecks">
    <legend>Categories</legend>
    {entries.map(([slug, name, count], i) => {
      const checked = choices.includes(slug);
      if (i >= limit && !expanded && !checked) return null;
      return <label key={slug}>
        <input type="checkbox" name="dept" value={slug} checked={checked}
          onChange={() => setChoices(checked ? choices.filter(s=>s!==slug) : [...choices,slug])}/>
        <span aria-hidden="true"><Check size={13} strokeWidth={3}/></span>
        {name}<small>{count}</small>
      </label>;
    })}
    {(extra > 0 || expanded) && <button type="button" className="moreDepartments" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>
      {expanded ? 'Show fewer' : 'Show '+extra+' more'} <ChevronDown size={15}/>
    </button>}
  </fieldset>;
}
