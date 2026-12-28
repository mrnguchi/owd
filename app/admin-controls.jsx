import { db } from '../lib/db.mjs';
import { addChatNote, closeMessage, createAdmin, setAdminActive } from './admin-actions';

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
    LEFT JOIN closed_messages ON closed_messages.id = messages.id ORDER BY created DESC LIMIT 200`).all();
  return <><h1>Messages</h1>
    {query.issue && <p className="notice" role="alert">Enter a name, note and valid email if supplied.</p>}
    {entries.length ? entries.map(entry => {
      const details = JSON.parse(entry.details);
      return <article key={entry.id}><h2>{entry.kind} · {entry.closed ? 'Closed' : 'Open'}</h2>
        <p>{[details.name, details.company, details.email, details.phone].filter(Boolean).join(' · ')}</p>
        {(details.topic||details.reference)&&<p><strong>{details.topic}</strong> {details.reference}</p>}
        {details.product && <p>{details.product}</p>}<p>{details.message}</p>
        {!entry.closed && <form action={closeMessage}><input type="hidden" name="id" value={entry.id} /><button>Close conversation</button></form>}
      </article>;
    }) : <p>No messages yet.</p>}
    <h2>Add a chat note</h2>
    <form action={addChatNote} className="form">
      <label>Name<input name="name" required maxLength="120" /></label>
      <label>Email<input type="email" name="email" maxLength="254" /></label>
      <label>Note<textarea name="message" maxLength="4000" required /></label>
      <button className="jax-btn">Add note</button>
    </form>
  </>;
}


