import {holidayPrice} from './holiday.mjs';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { commerceSchema } from './commerce-schema.mjs';

let database;
export function db() {
  if (database) return database;
  const directory = process.env.OUTLET_DATA_DIR || join(process.cwd(), 'data');
  mkdirSync(directory, { recursive: true });
  const connection = new DatabaseSync(join(directory, 'outlet.sqlite'));
  try {
    connection.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL,
        price INTEGER NOT NULL CHECK(price >= 0), inventory INTEGER NOT NULL CHECK(inventory >= 0),
        active INTEGER NOT NULL, details TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS orders (
        id TEXT PRIMARY KEY, cart_id TEXT NOT NULL, customer TEXT NOT NULL,
        items TEXT NOT NULL, total INTEGER NOT NULL, created TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending review'
      );
      CREATE TABLE IF NOT EXISTS messages (
        id TEXT PRIMARY KEY, kind TEXT NOT NULL, details TEXT NOT NULL, created TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS carts (id TEXT PRIMARY KEY, items TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY);
    `);
    connection.exec(commerceSchema);
    connection.exec('BEGIN IMMEDIATE');
    if (!connection.prepare("SELECT 1 FROM metadata WHERE key = 'catalog'").get()) {
      const source = JSON.parse(readFileSync(join(process.cwd(), 'content', 'catalog.json'), 'utf8'));
      const insert = connection.prepare('INSERT INTO products VALUES (?, ?, ?, ?, ?, ?, ?)');
      for (const product of source.products) {
        insert.run(product.id, product.slug, product.title, product.price, product.inventory, product.active ? 1 : 0, JSON.stringify(product.details));
      }
      connection.exec("INSERT INTO metadata VALUES ('catalog')");
    }
    // Apply once to both seeded and existing catalogs. Preserve manual repricing.
    if (!connection.prepare("SELECT 1 FROM metadata WHERE key = 'price-review-v1'").get()) {
      const prices = JSON.parse(readFileSync(join(process.cwd(), 'content/price-review-v1.json'), 'utf8'));
      const revise = connection.prepare('UPDATE products SET price=? WHERE id=? AND price=? AND active=1 AND inventory>0');
      for (const [id, previous, revised] of prices) revise.run(revised, id, previous);
      connection.exec("INSERT INTO metadata VALUES ('price-review-v1')");
    }
    // Import once on both new and deployed databases without resetting admin edits.
    for(const [key,file] of [['partner-lots-v1','partner-lots.json'],['partner-lots-v2','partner-lots-2.json']]) {
      if(connection.prepare("SELECT 1 FROM metadata WHERE key=?").get(key)) continue;
      const lots=JSON.parse(readFileSync(join(process.cwd(),'content',file),'utf8'));
      const add=connection.prepare('INSERT INTO products (id,slug,title,price,inventory,active,details) VALUES (?,?,?,?,?,?,?) ON CONFLICT DO NOTHING');
      for (const lot of lots) add.run(lot.id,lot.slug,lot.title,lot.price,lot.inventory,Number(lot.active),JSON.stringify(lot.details));
      connection.prepare('INSERT INTO metadata VALUES (?)').run(key);
    }
    connection.exec('COMMIT');
    database = connection;
    return database;
  } catch (error) {
    connection.close();
    throw error;
  }
}

export function transaction(work) {
  const connection = db();
  connection.exec('BEGIN IMMEDIATE');
  try {
    const result = work(connection);
    connection.exec('COMMIT');
    return result;
  } catch (error) {
    connection.exec('ROLLBACK');
    throw error;
  }
}

const covers = JSON.parse(readFileSync(join(process.cwd(), 'content/cover-photos.json'), 'utf8'));

function unpack(row) {
  const item = { ...row, ...JSON.parse(row.details) };
  if (/^Amazon Customer Returns\b/i.test(item.title) && !item.categories.includes('amazon-returns')) {
    item.categories.push('amazon-returns');
  }
  // Respect subsequent cover changes and gallery removals.
  const cover = covers[item.slug];
  if (cover && item.images[0] === cover[0]) {
    const index = item.images.indexOf(cover[1]);
    if (index > 0) item.images.unshift(...item.images.splice(index, 1));
  }
  return item;
}

const visibleProduct = "active=1 AND (price>=5000 OR (price=0 AND inventory=0 AND json_extract(details,'$.inquiryOnly')=1))";

export function products(publicOnly = true) {
  const sql = publicOnly ? 'SELECT * FROM products WHERE '+visibleProduct : 'SELECT * FROM products';
  const items=db().prepare(sql).all().map(unpack);
  const now=Date.now();
  return publicOnly?items.map(item=>holidayPrice(item,now)):items;
}

export function product(slug) {
  const row = db().prepare('SELECT * FROM products WHERE slug = ? AND '+visibleProduct).get(slug);
  return row ? holidayPrice(unpack(row)) : null;
}

export function cartItems(id, connection = db()) {
  if (!id) return [];
  const row = connection.prepare('SELECT items FROM carts WHERE id = ?').get(id);
  return row ? JSON.parse(row.items) : [];
}

export function cartLines(id, connection = db()) {
  const now=Date.now();
  const lookup = connection.prepare('SELECT * FROM products WHERE id = ? AND active = 1 AND price >= 5000');
  return cartItems(id, connection).map(({ productId, quantity }) => {
    const row = lookup.get(productId);
    return { productId, quantity, item: row ? holidayPrice(unpack(row),now) : null };
  });
}

export const money = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);


