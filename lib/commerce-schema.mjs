export const commerceSchema = `
  CREATE TABLE IF NOT EXISTS admins (
    email TEXT PRIMARY KEY, name TEXT NOT NULL, password TEXT NOT NULL, active INTEGER NOT NULL, created TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS admin_account_sessions (
    id TEXT PRIMARY KEY, email TEXT NOT NULL REFERENCES admins(email), expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS closed_messages (id TEXT PRIMARY KEY REFERENCES messages(id), closed TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS articles (
    slug TEXT PRIMARY KEY, title TEXT NOT NULL, excerpt TEXT NOT NULL, body TEXT NOT NULL,
    date TEXT NOT NULL, published INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS coupons (
    code TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, value INTEGER NOT NULL,
    minimum INTEGER NOT NULL DEFAULT 0, usage_limit INTEGER, usage_count INTEGER NOT NULL DEFAULT 0,
    starts TEXT, ends TEXT, active INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS cart_options (
    cart_id TEXT PRIMARY KEY, coupon TEXT, visit TEXT, offer TEXT
  );
  CREATE TABLE IF NOT EXISTS order_options (
    order_id TEXT PRIMARY KEY REFERENCES orders(id), subtotal INTEGER NOT NULL, discount INTEGER NOT NULL,
    coupon TEXT, delivery TEXT NOT NULL, offer TEXT
  );
  CREATE TABLE IF NOT EXISTS appointments (
    order_id TEXT PRIMARY KEY REFERENCES orders(id), product_id TEXT NOT NULL REFERENCES products(id),
    start TEXT NOT NULL, end TEXT NOT NULL, expires TEXT NOT NULL,
    status TEXT NOT NULL, amount INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS appointments_by_time ON appointments(start, status, expires);
  CREATE TABLE IF NOT EXISTS payments (
    order_id TEXT PRIMARY KEY REFERENCES orders(id), amount INTEGER NOT NULL, provider TEXT NOT NULL,
    status TEXT NOT NULL, remote_id TEXT UNIQUE, checkout_url TEXT, transaction_ref TEXT, paid_at TEXT
  );
  CREATE TABLE IF NOT EXISTS pickup_balances (
    order_id TEXT PRIMARY KEY REFERENCES orders(id), amount INTEGER NOT NULL, paid_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS payment_events (id TEXT PRIMARY KEY, received_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS mail_queue (
    id TEXT PRIMARY KEY, order_id TEXT REFERENCES orders(id), stage TEXT NOT NULL, recipient TEXT NOT NULL,
    subject TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'queued',
    attempts INTEGER NOT NULL DEFAULT 0, next_attempt INTEGER NOT NULL DEFAULT 0,
    error TEXT, created TEXT NOT NULL
  );
`;


