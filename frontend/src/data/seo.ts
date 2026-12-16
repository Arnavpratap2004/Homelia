// Search engine details for every public page. Used in the browser (components/RouteMeta) and at
// build time (vite.config.ts writes one HTML file per page plus sitemap.xml), so keep this file
// free of browser-only code and of imports other than plain data modules.
import { brands, categories, products, type Product } from './products';

export const SITE_URL = 'https://www.homelia.studio';

/** Name, address and phone exactly as shown in the footer and on the contact page */
export const BUSINESS = {
    name: 'Homelia',
    description: 'Authorized Durian and Rockstar laminate distributor in Patna, supplying decorative laminates, sunmica and compact laminates for home interiors, kitchens, wardrobes and offices.',
    phone: '+91-98352-68202',
    email: 'prabhatkumarbxr@gmail.com',
    streetAddress: 'Near RPS More',
    locality: 'Patna',
    region: 'Bihar',
    postalCode: '801503',
    country: 'IN',
    /** Homelia's Google Business Profile, so directions open the listing and its reviews */
    mapUrl: 'https://maps.app.goo.gl/4cpma6sbt2fWT4HfA',
    /** Opens the "write a review" box on the Google Business Profile */
    reviewUrl: 'https://g.page/r/CeV3dMqPqYzfEBM/review',
} as const;

export interface PageMeta {
    title: string;
    description: string;
    /** Canonical path, without the domain */
    path: string;
    image?: string;
    noindex?: boolean;
    jsonLd?: Record<string, unknown>[];
}

const DEFAULT_IMAGE = '/editorial/walnut-interior.webp';
const absolute = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path}`);
const brandName = (id: string) => brands.find(brand => brand.id === id)?.name ?? 'Homelia';

export const businessJsonLd = (): Record<string, unknown> => ({
    '@context': 'https://schema.org',
    '@type': 'HomeAndConstructionBusiness',
    '@id': `${SITE_URL}/#business`,
    name: BUSINESS.name,
    description: BUSINESS.description,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/editorial/homelia-wordmark.webp`,
    image: absolute(DEFAULT_IMAGE),
    telephone: BUSINESS.phone,
    email: BUSINESS.email,
    priceRange: '₹₹',
    address: {
        '@type': 'PostalAddress',
        streetAddress: BUSINESS.streetAddress,
        addressLocality: BUSINESS.locality,
        addressRegion: BUSINESS.region,
        postalCode: BUSINESS.postalCode,
        addressCountry: BUSINESS.country,
    },
    hasMap: BUSINESS.mapUrl,
    sameAs: [BUSINESS.mapUrl],
    areaServed: [{ '@type': 'City', name: 'Patna' }, { '@type': 'State', name: 'Bihar' }, { '@type': 'Country', name: 'India' }],
    openingHoursSpecification: [{
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
        opens: '09:00',
        closes: '19:00',
    }],
    brand: brands.map(brand => ({ '@type': 'Brand', name: brand.name })),
    knowsAbout: ['Laminates', 'Sunmica', 'Decorative laminates', 'Compact laminates', 'Exterior laminates', 'Home interiors'],
});

function productJsonLd(product: Product, path: string): Record<string, unknown> {
    return {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        sku: product.sku,
        description: product.description,
        image: product.images.filter(image => image.startsWith('/') || image.startsWith('http')).map(absolute),
        brand: { '@type': 'Brand', name: brandName(product.brand) },
        category: `${product.texture} laminate`,
        url: absolute(path),
        ...(product.price !== null && {
            offers: {
                '@type': 'Offer',
                price: product.price,
                priceCurrency: 'INR',
                availability: product.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
                url: absolute(path),
                seller: { '@id': `${SITE_URL}/#business` },
            },
        }),
    };
}

const PAGES: Record<string, Omit<PageMeta, 'path'>> = {
    '/': {
        title: 'Laminates, Sunmica & Plywood in Patna | Homelia Laminates',
        description: 'Homelia is an authorized Durian and Rockstar laminate dealer in Patna. Visit our showroom near RPS More for sunmica, woodgrain, marble and gloss laminates for home interiors.',
    },
    '/catalog': {
        title: 'Buy Laminate Sheets in Patna | Woodgrain, Marble & Gloss – Homelia',
        description: 'Browse decorative, compact, exterior and fire-retardant laminates (sunmica) from Durian and Rockstar. Prices per sheet, samples, and delivery across Patna and Bihar.',
    },
    '/brands/durian': {
        title: 'Durian Laminates Dealer in Patna | Homelia',
        description: 'See Durian laminate collections in Patna: woodgrains, solids, high gloss, exterior and compact sheets. Authorized distributor with showroom near RPS More.',
    },
    '/brands/rockstar': {
        title: 'Rockstar Laminates Dealer in Patna | Homelia',
        description: 'Explore Rockstar laminates in Patna: concrete, metallic, fabric and teak finishes for modern home interiors. Authorized distributor with dealer pricing.',
    },
    '/contact': {
        title: 'Laminate Showroom near RPS More, Patna | Contact Homelia',
        description: 'Visit Homelia near RPS More, Patna, Monday to Saturday 9 AM to 7 PM. Call +91 98352 68202 for laminate and sunmica prices, samples and bulk orders.',
    },
    '/faq': {
        title: 'Laminate & Sunmica Questions Answered | Homelia Patna',
        description: 'Answers on laminate sizes, finishes, MOQ, GST invoices, samples and delivery in Patna and across India from Homelia, an authorized Durian and Rockstar distributor.',
    },
    '/bulk-order': {
        title: 'Bulk Laminate Orders for Contractors & Designers | Homelia Patna',
        description: 'Volume pricing on Durian and Rockstar laminates for builders, interior designers and furniture makers in Patna and Bihar. Share your project for a bulk quote.',
    },
    '/request-quote': {
        title: 'Request a Laminate Price Quote | Homelia Patna',
        description: 'Tell us the laminates and quantities you need and get a project price from Homelia, Patna’s authorized Durian and Rockstar distributor.',
    },
    '/sample-order': {
        title: 'Order Laminate Samples | Homelia',
        description: 'Order laminate samples to see the colour, grain and texture before you buy. Durian and Rockstar finishes from Homelia, Patna.',
    },
};

// Account, cart and staff pages are useful to people but not to search results
const PRIVATE: [RegExp, string][] = [
    [/^\/admin/, 'Admin'], [/^\/dealer/, 'Dealer portal'], [/^\/business/, 'Business sign-in'], [/^\/dashboard/, 'Your account'],
    [/^\/cart/, 'Cart'], [/^\/checkout/, 'Checkout'], [/^\/login/, 'Sign in'], [/^\/logout/, 'Signing out'],
];

export function pageMeta(pathname: string, search = ''): PageMeta {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    const params = new URLSearchParams(search);

    const privatePage = PRIVATE.find(([pattern]) => pattern.test(path));
    if (privatePage) return { title: `${privatePage[1]} | Homelia`, description: PAGES['/'].description, path, noindex: true };

    if (path === '/') return { ...PAGES['/'], path, jsonLd: [businessJsonLd()] };
    if (path === '/contact') return { ...PAGES['/contact'], path, jsonLd: [businessJsonLd()] };

    if (path === '/catalog') {
        const q = params.get('q')?.trim();
        // Internal search results and the wishlist shouldn't compete with real pages in Google
        if (q) return { ...PAGES['/catalog'], title: `“${q.slice(0, 40)}” laminates | Homelia`, path, noindex: true };
        if (params.get('saved') === '1') return { ...PAGES['/catalog'], title: 'Your saved laminates | Homelia', path, noindex: true };
        const category = categories.find(item => item.id === params.get('category'));
        if (category) {
            return {
                title: `${category.name} in Patna | Homelia`,
                description: `${category.description}. Buy ${category.name.toLowerCase()} from Durian and Rockstar at Homelia, Patna.`,
                path: `/catalog?category=${category.id}`,
            };
        }
        return { ...PAGES['/catalog'], path };
    }

    const productMatch = /^\/product\/([^/]+)$/.exec(path);
    if (productMatch) {
        const product = products.find(item => item.id === decodeURIComponent(productMatch[1]));
        if (!product) return { title: 'Laminate | Homelia Patna', description: PAGES['/catalog'].description, path };
        const price = product.price !== null ? ` ₹${product.price.toLocaleString('en-IN')} per sheet.` : ' Price on request.';
        return {
            title: `${product.name} ${product.texture} Laminate (${product.sku}) | Homelia Patna`,
            description: `${product.description}${price} ${brandName(product.brand)} from Homelia, Patna.`.slice(0, 300),
            path,
            image: product.images.find(image => image.startsWith('/')),
            jsonLd: [productJsonLd(product, path)],
        };
    }

    const page = PAGES[path];
    if (page) return { ...page, path };
    return { title: 'Page not found | Homelia', description: PAGES['/'].description, path, noindex: true };
}

/** Public pages written as static HTML at build time and listed in sitemap.xml */
export function publicPaths(): string[] {
    return [...Object.keys(PAGES), ...products.map(product => `/product/${product.id}`)];
}

const escapeAttr = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The <head> tags for a page, between the page-meta markers in index.html */
export function headTags(meta: PageMeta): string {
    const url = absolute(meta.path);
    const image = absolute(meta.image || DEFAULT_IMAGE);
    const tags = [
        `<title>${escapeAttr(meta.title)}</title>`,
        `<meta name="description" content="${escapeAttr(meta.description)}" />`,
        meta.noindex ? '<meta name="robots" content="noindex, follow" />' : '',
        `<link rel="canonical" href="${escapeAttr(url)}" />`,
        `<meta property="og:title" content="${escapeAttr(meta.title)}" />`,
        `<meta property="og:description" content="${escapeAttr(meta.description)}" />`,
        `<meta property="og:url" content="${escapeAttr(url)}" />`,
        `<meta property="og:image" content="${escapeAttr(image)}" />`,
        ...(meta.jsonLd || []).map(data => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`),
    ];
    return tags.filter(Boolean).join('\n  ');
}

/** Replace the page-meta block in the built index.html */
export function withHead(html: string, meta: PageMeta): string {
    return html.replace(/<!-- page-meta -->[\s\S]*?<!-- \/page-meta -->/, `<!-- page-meta -->\n  ${headTags(meta)}\n  <!-- /page-meta -->`);
}

export function sitemapXml(lastModified = new Date().toISOString().slice(0, 10)): string {
    const categoryPaths = categories.map(category => `/catalog?category=${category.id}`);
    const urls = [...publicPaths(), ...categoryPaths].map(path => {
        const priority = path === '/' ? '1.0' : path.startsWith('/product/') ? '0.6' : '0.8';
        return `  <url><loc>${escapeAttr(absolute(path))}</loc><lastmod>${lastModified}</lastmod><priority>${priority}</priority></url>`;
    });
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}
