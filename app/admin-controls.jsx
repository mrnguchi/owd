import {Search,ArrowRight} from 'lucide-react';
import { db } from '../lib/db.mjs';
import { token } from '../lib/session.mjs';
import { sendReply, addChatNote, closeMessage, createAdmin, setAdminActive } from './admin-actions';

export function Accounts({ query }) {
  const accounts = db().prepare('SELECT name, email, active FROM admins ORDER BY created DESC').all();
  return <><h1>Administrators</h1>
    {query.saved && <p className="notice">Administrator added.</p>}
    {query.issue && <p className="notice" role="alert">{query.issue === 'owner' ? 'Use the environment administrator to change account access.' : query.issue === 'duplicate' ? 'That email is already registered.' : 'Enter a name, valid email and a password of at least 16 characters.'}</p>}
    {accounts.map(account => <div className="line" key={account.email}>
      <span>{account.name} · {account.email} · {account.active ? 'Active' : 'Disabled'}</span>
      <form action={setAdminActive}><input type="hidden" name="email" value={account.email} /><button name="active" value={account.active ? '0' : '1'}>{account.active ? 'Disable access' : 'Enable access'}</button></form>
    </div>)}
    <h2>Add an administrator</h2>
    <form action={createAdmin} className="form">
      <label>Name<input name="name" required maxLength="120" /></label>
      <label>Email<input type="email" name="email" required maxLength="254" /></label>
      <label>Password<input type="password" name="password" autoComplete="new-password" required minLength="16" /></label>
      <button className="jax-btn">Add administrator</button>
    </form>
  </>;
}

export function Messages({ query }) {
  const entries = db().prepare(`SELECT messages.*, closed_messages.closed FROM messages
    LEFT JOIN closed_messages ON closed_messages.id = messages.id ORDER BY created DESC`).all();
  const q=String(query.q||'').toLowerCase().trim();
  const filtered=entries.filter(e=>(query.state==='open'?!e.closed:query.state==='closed'?e.closed:true)&&(e.kind+' '+e.details).toLowerCase().includes(q));
  const page=Math.max(1,Math.min(Math.ceil(filtered.length/15),parseInt(query.page)||1));
  const href=n=>'/admin/messages?'+new URLSearchParams({q,state:query.state||'',page:n});

  return <><h1>Inbox</h1>
    <div className="inboxTools">
      {['','open','closed'].map(state=><a href={'/admin/messages?'+new URLSearchParams({state,q})} key={state} aria-current={(query.state||'')===state?'page':undefined}>{state||'All'}</a>)}
      <form action="/admin/messages"><Search size={16}/><input type="hidden" name="state" value={query.state||''}/><input type="search" placeholder="Search messages" name="q" defaultValue={q} aria-label="Search messages"/><button aria-label="Search messages"><ArrowRight size={16}/></button></form>
    </div>
    {query.queued&&<p className="notice">Reply queued. <a href="/admin/email">Check delivery</a></p>}
    {query.issue && <p className="notice" role="alert">Check the email address and message.</p>}
    {filtered.length ? filtered.slice(15*(page-1),15*page).map(entry => {
      const details = JSON.parse(entry.details);
      return <article className="workCard" key={entry.id}>
        <header><span className="monogram">{(details.name||entry.kind).slice(0,1).toUpperCase()}</span>
          <div><strong>{details.name||entry.kind}</strong><small>{[details.company, details.email, details.phone].filter(Boolean).join(' · ')}</small></div>
          <span className="workState" data-muted={!!entry.closed}>{entry.closed?'Closed':'Open'}</span></header>
        <div className="workBody"><strong>{details.topic||entry.kind}</strong> {details.reference}
          {details.product && <p>{details.product}</p>}<p>{details.message}</p></div>
        <small>{entry.kind} · {new Date(entry.created).toLocaleString('en-US',{timeZone:'America/Los_Angeles',dateStyle:'medium',timeStyle:'short'})} PT</small>
        {details.email&&<details><summary>Reply by email</summary>
          <form action={sendReply} className="form"><input type="hidden" name="key" value={token()}/><input type="hidden" name="id" value={entry.id}/>
          <label>Message<textarea name="body" required maxLength={8000}/></label><button>Send reply</button></form>
        </details>}
        {!entry.closed && <form action={closeMessage}><input type="hidden" name="id" value={entry.id} /><button>Close conversation</button></form>}
      </article>;
    }) : <p>{entries.length?'No matching messages.':'No messages yet.'}</p>}
    <div className="deskPages">{page>1&&<a href={href(page-1)}>Previous</a>}<span>{filtered.length} {filtered.length===1?'message':'messages'}</span>{page*15<filtered.length&&<a href={href(page+1)}>Next</a>}</div>
    <details className="workCard"><summary>Add a chat note</summary>
    <form action={addChatNote} className="form">
      <label>Name<input name="name" required maxLength="120" /></label>
      <label>Email<input type="email" name="email" maxLength="254" /></label>
      <label>Note<textarea name="message" maxLength="4000" required /></label>
      <button className="jax-btn">Add note</button>
    </form></details>
  </>;
}


