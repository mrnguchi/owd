'use server';

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { redirect } from 'next/navigation';
import { articles } from '../lib/editorial.mjs';
import { db } from '../lib/db.mjs';
import { adminSession, token } from '../lib/session.mjs';
import { categories, cleanHtml } from '../lib/content.mjs';

const read = (form, name, length = 200) => String(form.get(name) ?? '').trim().slice(0, length);
const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function saveListing(form) {
  if (!(await adminSession())) redirect('/login');
  const id = read(form, 'id');
  const existing = id && db().prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (id && !existing) redirect('/admin/products');
  const path = '/admin/products/' + (existing ? encodeURIComponent(id) : 'new');
  const slug = read(form, 'slug');
  const title = read(form, 'title');
  const price = read(form, 'price');
  const count = read(form, 'inventory');
  const inventory = Number(count);
  const active = Number(form.has('active'));
  const current = existing ? JSON.parse(existing.details) : {};
  const cents = Math.round(Number(price) * 100);
  const category = read(form, 'category');
  const picture = read(form, 'image', 500);
  const localPicture = /^\/(?:uploads|brand)\/[a-z0-9_./-]+\.(?:png|jpe?g|webp|avif)$/i.test(picture)
    && !picture.includes('..') && existsSync(join(process.cwd(), 'public', picture));
  const collision = db().prepare('SELECT id FROM products WHERE slug = ?').get(slug);
  if (!title || !validSlug.test(slug) || !/^\d{1,8}(?:\.\d{1,2})?$/.test(price) || !/^\d{1,7}$/.test(count)
    || inventory > 1_000_000 || (active && cents < 5000 && !(current.inquiryOnly && !inventory && cents===0)) || (picture && !localPicture)
    || (category && !categories.some(entry => entry.slug === category)) || (collision && collision.id !== id)) redirect(path + '?issue=details');

  const images = [...new Set([picture, ...(current.images || [])].filter(Boolean))];
  const details = {
    ...current, images: images.length ? images : ['/brand/product-photo-unavailable.svg'],
    categories: category ? [category, ...(current.categories || []).slice(1).filter(value => value !== category)] : [],
    description: cleanHtml(read(form, 'description', 30000)),
    shortDescription: cleanHtml(read(form, 'summary', 4000)),
    condition: read(form, 'condition', 80), warehouse: read(form, 'warehouse', 120),
    seoTitle: read(form, 'seoTitle'), seoDescription: read(form, 'seoDescription'),
    created: current.created || new Date().toISOString(),
  };
  const key = id || token();
  try {
    db().prepare(`INSERT INTO products VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET
      slug=excluded.slug, title=excluded.title, price=excluded.price, inventory=excluded.inventory, active=excluded.active, details=excluded.details`)
      .run(key, slug, title, cents, inventory, active, JSON.stringify(details));
  } catch (error) {
    if (!String(error.message).includes('UNIQUE constraint failed: products.slug')) throw error;
    redirect(path + '?issue=details');
  }
  redirect('/admin/products/' + encodeURIComponent(key) + '?saved=1');
}

export async function archiveListing(form) {
  if (!(await adminSession())) redirect('/login');
  db().prepare('UPDATE products SET active = 0 WHERE id = ?').run(read(form, 'id'));
  redirect('/admin/products');
}

export async function saveArticle(form) {
  if (!(await adminSession())) redirect('/login');
  articles(false);
  const existing = read(form, 'existing');
  const slug = read(form, 'slug');
  const title = read(form, 'title');
  const excerpt = cleanHtml(read(form, 'excerpt', 2000));
  const body = cleanHtml(read(form, 'body', 100_000));
  const date = new Date().toISOString();
  const published = Number(form.has('published'));
  const path = '/admin/blog/' + (existing ? encodeURIComponent(existing) : 'new');
  if (!validSlug.test(slug) || !title || !body || (existing && existing !== slug)) redirect(path + '?issue=details');
  if (existing) db().prepare("UPDATE articles SET title=?, excerpt=?, body=?, published=?, date=CASE WHEN date='' THEN ? ELSE date END WHERE slug=?")
    .run(title, excerpt, body, published, date, slug);
  else {
    const result = db().prepare('INSERT OR IGNORE INTO articles VALUES (?, ?, ?, ?, ?, ?)').run(slug, title, excerpt, body, date, published);
    if (!result.changes) redirect(path + '?issue=details');
  }
  redirect('/admin/blog/' + slug + '?saved=1');
}

export async function archiveArticle(form) {
  if (!(await adminSession())) redirect('/login');
  articles(false);
  db().prepare('UPDATE articles SET published=0 WHERE slug=?').run(read(form, 'slug'));
  redirect('/admin/blog');
}
