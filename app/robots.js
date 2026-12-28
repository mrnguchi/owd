export const dynamic = 'force-dynamic';
import {indexable, absolute} from '../lib/seo.mjs';
export default function robots() {
  if (!indexable) {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/login', '/cart', '/checkout', '/order-confirmation', '/webhooks'] },
    sitemap: absolute('/sitemap.xml') };
}
