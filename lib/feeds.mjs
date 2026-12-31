import { standardFreight } from './coupons.mjs';
import { publicGuides } from './seo.mjs';
import { categories, plainText } from './content.mjs';
import manifest from '../content/legacy-routes.json';
import { articles } from './editorial.mjs';
import { products } from './db.mjs';

const escape = value => String(value ?? '').replace(/[<>&"']/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[char]);
const absolute = path => new URL(path, process.env.SITE_URL || 'http://127.0.0.1:3188').href;
const response = text => new Response('<?xml version="1.0" encoding="UTF-8"?>\n' + text, {
  headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
});
const element = (name, value) => '<' + name + '>' + escape(value) + '</' + name + '>';
const location = path => element('loc', absolute(path));
const productPath = item => '/products/' + encodeURIComponent(item.slug);

export function sitemapIndex() {
  return response('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    ['/pages-sitemap.xml', '/product-sitemap.xml'].map(path => '<sitemap>' + location(path) + '</sitemap>').join('') + '</sitemapindex>');
}

export function pagesSitemap() {
  const paths = ['/', '/products', '/faq', '/about-us', '/contact-us', '/shipping', '/return-refund', '/sell-inventory', '/blog'];
  const active = new Set(products().flatMap(p=>p.categories));
  paths.push(...categories.filter(c=>active.has(c.slug) && !Object.hasOwn(manifest.redirects,'/category/'+c.slug)).map(category => '/category/' + encodeURIComponent(category.slug)));
  paths.push(...articles().filter(post=>!['feed','embed'].includes(post.slug)).map(post => '/blog/' + encodeURIComponent(post.slug)));
  paths.push(...Object.keys(manifest.guides).filter(publicGuides).map(slug => '/buying-guides/' + encodeURIComponent(slug)));
  return response('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    paths.map(path => '<url>' + location(path) + '</url>').join('') + '</urlset>');
}

export function productSitemap() {
  return response('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' +
    products().map(item => '<url>' + location(productPath(item)) +
      item.images.filter(path => path.startsWith('/uploads/')).slice(0, 10).map(path => '<image:image>' + element('image:loc', absolute(path)) + '</image:image>').join('') + '</url>').join('') +
    '</urlset>');
}

export function merchantFeed() {
  const items = products().filter(item => !item.inquiryOnly || item.inventory > 0).map(item => {
    const images = item.images.filter(path => path.startsWith('/uploads/'));
    if (!images.length) return '';
    const condition = {New:'new',Used:'used',Refurbished:'refurbished'}[item.condition];
    if (!condition) return '';
    return '<item>' + element('g:id', item.id) + element('g:title', plainText(item.seoTitle || item.title).slice(0, 150)) +
      element('g:description', plainText(item.buyingNotes ? item.description : item.seoDescription || item.shortDescription || item.description || item.title).slice(0, 5000)) +
      element('g:link', absolute(productPath(item))) + element('g:image_link', absolute(images[0])) +
      images.slice(1, 11).map(path => element('g:additional_image_link', absolute(path))).join('') +
      element('g:availability', item.inventory > 0 ? 'in_stock' : 'out_of_stock') + element('g:condition', condition) +
      element('g:price', ((item.regularPrice||item.price) / 100).toFixed(2) + ' USD') +
      (item.regularPrice ? element('g:sale_price', (item.price / 100).toFixed(2) + ' USD') : '') +
      '<g:shipping>' + element('g:country', 'US') + element('g:service', 'Standard freight') + element('g:price', (standardFreight(item.price)/100).toFixed(2)+' USD') + '</g:shipping></item>';
  });
  return response('<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>' +
    element('title', 'Outlet Wholesale Distributors Product Feed') + element('link', absolute('/')) +
    element('description', 'Wholesale liquidation inventory') + items.join('') + '</channel></rss>');
}


