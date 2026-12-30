import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { db, transaction } from './db.mjs';

function ensureArticles() {
  seedArticles();
  const applied = "SELECT 1 FROM metadata WHERE key = 'guide-copy-v3'";
  if (db().prepare(applied).get()) return;
  transaction(tx => {
    if (tx.prepare(applied).get()) return;
    const revisions = JSON.parse(readFileSync(join(process.cwd(), 'content/guide-copy.json'), 'utf8'));
    const save = tx.prepare('UPDATE articles SET title=?, excerpt=?, body=? WHERE slug=?');
    for (const { slug, title, excerpt, body } of tx.prepare('SELECT * FROM articles').all()) {
      const edit = revisions[slug];
      if (!edit || edit.original !== createHash('sha256').update(JSON.stringify([title, excerpt, body])).digest('hex')) continue;
      // Leave historical context and the remainder of each guide intact.
      const rest = body.includes('From the retail archive') ? body :
        body.replace(/^\s*(?:<h2>(?:The Backstory|Introducing the latest|One potential option).*?<\/h2>\s*)?<p>.*?<\/p>/s, '');
      save.run(edit.title, edit.excerpt, '<p>' + edit.opening + '</p>' + rest, slug);
    }
    tx.exec("INSERT INTO metadata VALUES ('guide-copy-v3')");
  });
}

function seedArticles() {
  const connection = db();
  if (connection.prepare("SELECT 1 FROM metadata WHERE key = 'guide-freight-v2'").get()) return;
  transaction(tx => {
    if (tx.prepare("SELECT 1 FROM metadata WHERE key = 'guide-freight-v2'").get()) return;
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
    const revised = revisions['is-buying-liquidation-pallets-profitable'].body;
    const previous = [["$90. You spend","$85. You spend"],["$890","$885"],["$8.90","$8.85"],["$610","$615"],["$310","$315"],["just $10","just $15"],["leaves $50","leaves $55"],["$90 for freight","$85 for freight"],["$14.375, or $14.38 rounded up to the cent","$14.3125, or $14.32 rounded up to the cent"]].reduce((body, [from, to]) => body.replaceAll(to, from), revised);
    tx.prepare('UPDATE articles SET body=? WHERE slug=? AND body=?').run(revised, 'is-buying-liquidation-pallets-profitable', previous);
    tx.exec("INSERT OR IGNORE INTO metadata VALUES ('guide-review-v1'), ('guide-freight-v2')");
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
