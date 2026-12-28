import { categories } from '../lib/content.mjs';
import { article, articles } from '../lib/editorial.mjs';
import { money } from '../lib/db.mjs';
import { archiveArticle, archiveListing, saveArticle, saveListing } from './editorial-actions';
import { notFound } from 'next/navigation';

export function ProductAdmin({ list, id, query }) {
  if (!id) return <><h1>Manage products</h1><a href="/admin/products/new">Create product</a>
    {list.map(product => <div className="line" key={product.id}>
      <a href={'/admin/products/' + product.id}>{product.title}</a><span>{money(product.price)} · {product.inventory} available · {product.active ? 'Published' : 'Hidden'}</span>
    </div>)}
  </>;
  const item = id === 'new' ? null : list.find(product => product.id === id);
  if (!item && id !== 'new') notFound();
  return <><h1>{item ? 'Edit product' : 'Create product'}</h1>
    {query.saved && <p className="notice">Product saved.</p>}
    {query.issue && <p className="notice" role="alert">Check the slug, price, inventory and image path. Published lots require a price of $50 or higher.</p>}
    <form className="form" action={saveListing}>
      {item && <input type="hidden" name="id" value={id} />}
      <label>Title<input name="title" defaultValue={item?.title} required /></label>
      <label>Slug<input name="slug" defaultValue={item?.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></label>
      <label>Price (USD)<input name="price" type="number" min="0" step=".01" defaultValue={item && (item.price / 100).toFixed(2)} required /></label>
      <label>Inventory<input name="inventory" type="number" min="0" max="1000000" defaultValue={item?.inventory ?? 0} required /></label>
      <label>Category<select name="category" defaultValue={item?.categories[0] ?? ''}><option value="">None</option>{categories.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label>
      <label>Condition<input name="condition" defaultValue={item?.condition ?? ''} /></label>
      <label>Warehouse<input name="warehouse" defaultValue={item?.warehouse ?? ''} /></label>
      <label>Primary image path<input name="image" defaultValue={item?.images[0]?.startsWith('/uploads/') ? item.images[0] : ''} placeholder="/uploads/…" /></label>
      <label>Summary<textarea name="summary" defaultValue={item?.shortDescription ?? ''} /></label>
      <label>Description<textarea name="description" defaultValue={item?.description ?? ''} /></label>
      <label>SEO title<input name="seoTitle" defaultValue={item?.seoTitle ?? ''} /></label>
      <label>SEO description<textarea name="seoDescription" defaultValue={item?.seoDescription ?? ''} /></label>
      <label><span><input type="checkbox" name="active" defaultChecked={Boolean(item?.active)} /> Published</span></label>
      <button className="jax-btn">Save product</button>
    </form>
    {item?.active ? <form action={archiveListing} className="controls"><input type="hidden" name="id" value={id} /><button>Unpublish product</button></form> : null}
  </>;
}

export function BlogAdmin({ id, query }) {
  if (!id) return <><h1>Manage blog</h1><a href="/admin/blog/new">Create article</a>
    {articles(false).map(post => <div className="line" key={post.slug}><a href={'/admin/blog/' + post.slug}>{post.title}</a><span>{post.published ? 'Published' : 'Draft'}</span></div>)}
  </>;
  const post = id === 'new' ? null : article(id, false);
  if (!post && id !== 'new') notFound();
  return <><h1>{post ? 'Edit article' : 'Create article'}</h1>
    {query.saved && <p className="notice">Article saved.</p>}
    {query.issue && <p className="notice" role="alert">Enter a title, unique slug and article body.</p>}
    <form className="form" action={saveArticle}>
      {post && <input type="hidden" name="existing" value={post.slug} />}
      <label>Title<input name="title" defaultValue={post?.title} required /></label>
      <label>Slug<input name="slug" defaultValue={post?.slug} readOnly={Boolean(post)} pattern="[a-z0-9]+(-[a-z0-9]+)*" required /></label>
      <label>Excerpt<textarea name="excerpt" defaultValue={post?.excerpt} /></label>
      <label>Body (HTML)<textarea name="body" defaultValue={post?.body} required /></label>
      <label><span><input name="published" type="checkbox" defaultChecked={Boolean(post?.published)} /> Published</span></label>
      <button className="jax-btn">Save article</button>
    </form>
    {post?.published ? <form action={archiveArticle} className="controls"><input type="hidden" name="slug" value={post.slug} /><button>Unpublish article</button></form> : null}
  </>;
}
