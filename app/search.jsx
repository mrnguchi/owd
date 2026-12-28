'use client';

import { useRef, useState } from 'react';
import { ArrowRight, Search, X, ChevronDown } from 'lucide-react';
import Pager from './Pager';

export function SearchButton({ label }) {
  return <button className={label ? 'find' : 'searchIcon'} aria-label="Search inventory"
    onClick={() => document.getElementById('lot-search').showModal()}><Search size={21}/>{label}</button>;
}

export function LotSearch({ items }) {
  const dialog = useRef(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const terms = query.trim().toLowerCase().split(/\s+/);
  const matches = items.filter(item => terms.every(word => item.key.includes(word)));
  return <dialog id="lot-search" aria-label="Search inventory" ref={dialog}
    onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
    <div className="searchPanel">
      <form action="/products">
        <Search size={22}/>
        <input autoFocus name="q" value={query} placeholder="Search by product, brand or category" aria-label="Search by product, brand or category"
          onChange={event => { setQuery(event.target.value); setPage(1); }}/>
        <button type="button" aria-label="Close search" onClick={() => dialog.current.close()}><X/></button>
      </form>
      <p className="kicker" aria-live="polite">{query.trim() ? matches.length + ' matching ' + (matches.length === 1 ? 'lot' : 'lots') : 'Browse inventory'}</p>
      {matches.slice((page-1)*4,page*4).map(item => <a key={item.slug} href={'/products/'+item.slug}>
        <img src={item.image} alt=""/><span><strong>{item.name}</strong><small>{item.category} · {item.price}</small></span><ArrowRight size={18}/>
      </a>)}
      {!matches.length && <p>Try a shorter name or a different category.</p>}
      <Pager page={page} total={Math.ceil(matches.length/4)} onPage={setPage} label="results page"/>
    </div>
  </dialog>;
}

export function Featured({ children }) {
  const [more, setMore] = useState(false);
  return <section className="featured">
    <div className="section-title"><div><p className="kicker">From the catalog</p><h2>Featured lots</h2></div>
      <a className="textLink" href="/products">View all <ArrowRight size={18}/></a>
    </div>
    <div id="featured-lots">{children}</div>
    <button className="jax-btn featuredToggle" aria-controls="featured-lots" aria-expanded={more} onClick={() => setMore(!more)}>
      {more ? 'Show less' : 'View more'} <ChevronDown size={18}/>
    </button>
  </section>;
}


