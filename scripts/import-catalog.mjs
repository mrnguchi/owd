import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

if (!process.argv[2]) throw new Error('Pass the path to the Laravel project.');
const source = resolve(process.argv[2]);
const read = file => readFileSync(join(source, file), 'utf8');
const data = JSON.parse(read('database/outlet/catalog.json'));
const placeholder = '/brand/product-photo-unavailable.svg';

const summaries = JSON.parse(readFileSync('content/summaries.json', 'utf8'));
function localImage(value) {
  if (value?.startsWith('uploads/')) value = '/' + value;
  if (!value || !/^\/(?:uploads|brand)\/[a-z0-9_./-]+$/i.test(value) || value.includes('..')) return null;
  const alternatives = [value, value.replace(/\.[^.\/]+$/, '.avif'), value.replace(/\.[^.\/]+$/, '.webp')];
  return alternatives.find(path => existsSync(join(source, 'public', path))) ?? null;
}

const products = data.Product.map(row => {
  const categoryIds = new Set([row.primaryCategoryId, ...data.ProductCategory
    .filter(link => link.productId === row.id).map(link => link.categoryId)]);
  const images = data.ProductImage.filter(image => image.productId === row.id)
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.position - b.position)
    .map(image => localImage(image.url)).filter(Boolean);
  return {
    id: row.id, slug: row.slug, title: row.title,
    price: Math.round((Number(row.sellingPrice) || Number(row.retailValue) || 0) * 100),
    inventory: Math.max(0, Number(row.inventory) || 0), active: row.status === 'ACTIVE',
    details: {
      categories: data.Category.filter(category => categoryIds.has(category.id)).map(category => category.slug),
      condition: row.condition, warehouse: row.warehouse, shortDescription: summaries[row.id] || row.shortDescription,
      description: row.description, images: [...new Set(images.length ? images : [placeholder])],
      created: row.createdAt, seoTitle: row.seoTitle, seoDescription: row.seoDescription,
    },
  };
});
const pages = {};
for (const slug of ['about-us', 'faq', 'shipping', 'contact-us', 'sell-inventory']) {
  const html = read('resources/static-template/' + slug + '/index.html');
  const match = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (match) pages[slug] = match[1];
}
const supportTemplate = read('resources/views/store/page.blade.php');
const supportRoutes = {
  home: '/', products: '/products', 'contact.index': '/contact-us',
  'shipping.index': '/shipping', 'return-refund.index': '/return-refund',
};
for (const slug of ['about-us', 'faq', 'shipping']) {
  const marker = "($slug==='" + slug + "')";
  const section = supportTemplate.split(marker)[1]?.split(/\r?\n@else(?:if)?\b/)[0];
  if (!section) continue;
  pages[slug] = section
    .replace(/\{\{\s*route\('store\.([^']+)'[^}]*\}\}/g, (match, route) => supportRoutes[route] || '/contact-us')
    .replace(/<label[^>]*for="faq-search"[^>]*>.*?<\/label><input[^>]*id="faq-search"[^>]*>/, '')
    .replace(/<p data-faq-empty[^>]*>.*?<\/p>/, '')
    .replace(/<details><summary>(?:Can I submit an offer or use a coupon\?|How do reservation payments work\?)<\/summary>.*?<\/details>/g, '')
    .replace('select an available warehouse visit and complete the required payment', 'request a warehouse visit from the lot page')
    .replace('Choose an available weekday time on the product page. Appointments require at least 45 hours’ notice and last 50 minutes. Availability is checked again when you submit your request.', 'Use the lot page to request a warehouse visit and share your preferred dates.')
    .replace('Does choosing a time confirm my appointment?', 'Does sending a request confirm my appointment?')
    .replace('No. Your visit must be confirmed after the required payment is received and your selected time is verified.', 'Our team will contact you to confirm an appointment before you visit.')
    .replace('continue through checkout using an enabled payment method. An order received notice does not mean payment has been confirmed.', 'submit your order for review. Our team will confirm payment and delivery arrangements.');
}
const policy = read('resources/views/store/return-policy.blade.php').match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
if (policy) pages['return-refund'] = policy
  .replace(/^\s*@include.*$/gm, '')
  .replaceAll('{{ $supportEmail }}', 'sales@outletwholesaledistrubutors.com')
  .replaceAll('{{ $supportPhone }}', '(210) 336-0467')
  .replaceAll("{{ route('store.contact.index') }}", '/contact-us');
const catalog = {
  products,
  categories: data.Category.filter(category => category.isActive).sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ name, slug, parentId, description, seoTitle, seoDescription }) => ({ name, slug, parentId, description, seoTitle, seoDescription })),
  posts: data.blog_posts.filter(post => post.status === 'published' && !/^\d+$/.test(post.slug))
    .map(({ title, slug, excerpt, body, published_at }) => ({ title, slug, excerpt, body, date: published_at })),
  pages,
};
writeFileSync('content/catalog.json', JSON.stringify(catalog));
console.log('Imported', products.length, 'products,', catalog.categories.length, 'categories and', catalog.posts.length, 'published posts.');



