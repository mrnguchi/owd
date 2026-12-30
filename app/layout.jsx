import { origin, indexable } from '../lib/seo.mjs';
import '@fontsource/poppins/latin-600.css';
import './site.css';

export const metadata = {
  title: { default: 'Outlet Wholesale Distributors', template: '%s | Outlet Wholesale Distributors' },
  description: 'Browse wholesale pallets, truckloads and closeout inventory.',
  metadataBase: new URL(origin),
  icons:{icon:[{url:'/brand/owd-holiday.svg',type:'image/svg+xml'},{url:'/brand/owd-holiday-32.png',sizes:'32x32',type:'image/png'}],apple:'/brand/owd-holiday-180.png'},
  verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
  robots: { index:indexable, follow:indexable, ...(indexable?{'max-image-preview':'large'}:{}) },
};

import './vernep.css';
import './market.css';
import './guides.css';
export default function Layout({children}) { return <html lang="en" data-scroll-behavior="smooth"><body className="storefront">{children}</body></html>; }
