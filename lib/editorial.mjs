import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { db, transaction } from './db.mjs';

function ensureArticles() {
  const connection = db();
  if (connection.prepare("SELECT 1 FROM metadata WHERE key = 'guide-review-v1'").get()) return;
  transaction(tx => {
    if (tx.prepare("SELECT 1 FROM metadata WHERE key = 'guide-review-v1'").get()) return;
    const posts = JSON.parse(readFileSync(join(process.cwd(), 'content/catalog.json'), 'utf8')).posts;
    const insert = tx.prepare('INSERT OR IGNORE INTO articles VALUES (?, ?, ?, ?, ?, 1)');
    if (!tx.prepare("SELECT 1 FROM metadata WHERE key = 'articles'").get())
      for (const article of posts) insert.run(article.slug, article.title, article.excerpt ?? '', article.body ?? '', article.date ?? '');
    tx.exec("INSERT OR IGNORE INTO metadata VALUES ('articles')");
    const revisions = JSON.parse(readFileSync(join(process.cwd(), 'content/reviewed-guides.json'), 'utf8'));
    // Preserve changes made through the editorial dashboard.
    const revise = tx.prepare('UPDATE articles SET title=?, excerpt=?, body=? WHERE slug=? AND title=? AND excerpt=? AND body=?');
    for (const original of posts) {
      const update = revisions[original.slug];
      if (update) revise.run(update.title, update.excerpt, update.body, original.slug, original.title, original.excerpt ?? '', original.body ?? '');
    }
    tx.exec("INSERT INTO metadata VALUES ('guide-review-v1')");
  });
}

export function articles(publicOnly = true) {
  ensureArticles();
  return db().prepare('SELECT * FROM articles' + (publicOnly ? ' WHERE published = 1' : '') + ' ORDER BY date DESC, title').all();
}

export function article(slug, publicOnly = true) {
  ensureArticles();
  return db().prepare('SELECT * FROM articles WHERE slug = ?' + (publicOnly ? ' AND published = 1' : '')).get(slug);
}
