'use server';

import { redirect } from 'next/navigation';
import { db, transaction } from '../lib/db.mjs';
import { adminSession, token } from '../lib/session.mjs';
import { hashPassword } from '../lib/admin-accounts.mjs';

const read = (form, key, max) => String(form.get(key) ?? '').trim().slice(0, max);
const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createAdmin(form) {
  if (!(await adminSession())) redirect('/login');
  const email = read(form, 'email', 254).toLowerCase();
  const name = read(form, 'name', 120);
  const password = String(form.get('password') ?? '');
  if (!name || !validEmail.test(email) || password.length < 16 || password.length > 1024) redirect('/admin/admins?issue=details');
  const encoded = await hashPassword(password);
  const result = db().prepare('INSERT OR IGNORE INTO admins VALUES (?, ?, ?, 1, ?)').run(email, name, encoded, new Date().toISOString());
  redirect(result.changes ? '/admin/admins?saved=1' : '/admin/admins?issue=duplicate');
}

export async function setAdminActive(form) {
  const id = await adminSession();
  if (!id) redirect('/login');
  // The environment administrator is the recovery account.
  if (db().prepare('SELECT 1 FROM admin_account_sessions WHERE id = ?').get(id)) redirect('/admin/admins?issue=owner');
  const email = read(form, 'email', 254).toLowerCase();
  const active = Number(form.get('active') === '1');
  transaction(connection => {
    connection.prepare('UPDATE admins SET active = ? WHERE email = ?').run(active, email);
    if (!active) connection.prepare('DELETE FROM admin_account_sessions WHERE email = ?').run(email);
  });
  redirect('/admin/admins');
}

export async function addChatNote(form) {
  if (!(await adminSession())) redirect('/login');
  const name = read(form, 'name', 120);
  const email = read(form, 'email', 254);
  const message = read(form, 'message', 4000);
  if (!name || !message || (email && !validEmail.test(email))) redirect('/admin/chat?issue=details');
  db().prepare('INSERT INTO messages VALUES (?, ?, ?, ?)').run(token(), 'Chat note', JSON.stringify({name,email,message}), new Date().toISOString());
  redirect('/admin/chat');
}

export async function closeMessage(form) {
  if (!(await adminSession())) redirect('/login');
  const id = read(form, 'id', 64);
  db().prepare('INSERT OR IGNORE INTO closed_messages SELECT id, ? FROM messages WHERE id = ?').run(new Date().toISOString(), id);
  redirect('/admin/chat');
}

export async function sendReply(form) {
  if (!(await adminSession())) redirect('/login');
  const id=read(form,'id',64);
  const body=read(form,'body',8000);
  const key=read(form,'key',64);
  const entry=db().prepare('SELECT details FROM messages WHERE id=?').get(id);
  const recipient=entry && JSON.parse(entry.details).email;
  if (!body || !/^[a-f0-9]{64}$/.test(key) || !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(recipient||'')) redirect('/admin/messages?issue=details');
  db().prepare("INSERT OR IGNORE INTO mail_queue (id,stage,recipient,subject,body,created) VALUES (?,?,?,?,?,?)")
    .run(key,'reply',recipient,'Re: Your inquiry at Outlet Wholesale Distributors',body,new Date().toISOString());
  redirect('/admin/messages?queued=1');
}
