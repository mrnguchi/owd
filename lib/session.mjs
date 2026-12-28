import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { db } from './db.mjs';

export const token = () => randomBytes(32).toString('hex');
const digest = value => createHash('sha256').update(value).digest();

export function passwordMatches(password) {
  const configured = process.env.ADMIN_PASSWORD;
  return Boolean(configured?.length >= 16 && timingSafeEqual(digest(password), digest(configured)));
}

export function cookieOptions(maxAge) {
  return { httpOnly: true, sameSite: 'lax', path: '/', maxAge, secure: process.env.SITE_URL?.startsWith('https:') ?? false };
}

export async function adminSession() {
  const id = (await cookies()).get('outlet_admin')?.value;
  if (!id) return null;
  const account = db().prepare(`SELECT session.id FROM admin_account_sessions session JOIN admins account ON account.email = session.email
    WHERE session.id = ? AND session.expires > ? AND account.active = 1`).get(id, Date.now());
  if (account) return account.id;
  if ((process.env.ADMIN_PASSWORD?.length ?? 0) < 16) return null;
  return db().prepare('SELECT id FROM sessions WHERE id = ? AND expires > ?').get(id, Date.now())?.id ?? null;
}

