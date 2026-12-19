import { gattani, gattaniQuotePath } from './gattani';
import { products, type Product } from './products';

export const editorialImage = (name: string) => `/editorial/${name}.webp`;
// Spread onto above-the-fold images so the browser fetches them first.
export const highPriority = { fetchPriority: 'high' } as const;
export const catalogueRequestPath = '/contact?topic=catalogue#send-message';
export const sampleRequestPath = '/contact?topic=sample#send-message';
export const isGattaniBrand = (brand: unknown) => typeof brand === 'string' && brand.toLowerCase() === gattani.id;
export const wishlistPath = '/catalog?saved=1';

export const textureGroups = [
    { id: 'woodgrains', label: 'Woodgrains', match: /wood|grain|oak|walnut|teak/i },
    { id: 'solids', label: 'Solids', match: /solid|plain|uni[ -]?colou?r/i },
    { id: 'stone', label: 'Stone textures', match: /stone|slate|marble|concrete|granite|travertine/i },
] as const;

export function matchesTexture(product: Product, group: (typeof textureGroups)[number]) {
    return group.match.test(product.texture) || (group.id !== 'solids' && group.match.test(product.name));
}

export const moods = [
    { id: 'calm', title: 'Calm & Minimal', alt: 'Sunlit bedroom with pale oak wall panels', match: /minimal|airy|scandi|nordic|light oak|white|linen|ivory|beige/i },
    { id: 'bold', title: 'Bold & Expressive', alt: 'Dining room with deep green and burgundy finishes', match: /bold|industrial|moody|charcoal|black|metallic|concrete|bronze|burgundy/i },
    { id: 'warm', title: 'Warm & Inviting', alt: 'Warm walnut cabinetry in a sunlit kitchen', match: /warm|rich|walnut|woodgrain|teak|honey|amber/i },
    { id: 'elegant', title: 'Modern Elegance', alt: 'Modern living room with charcoal panels and a stone console', match: /sleek|modern|high.gloss|slate|marble|stone|silk|ash|refined/i },
] as const;

// The two APIs return Prisma enums, Decimal strings and productCode rather than sku.
// Known seed products also supply editorial imagery and fields omitted by list endpoints.
export function storefrontProduct(value: unknown, brand: Product['brand'] = gattani.id): Product | undefined {
    if (!value || typeof value !== 'object') return;
    const row = value as Record<string, unknown>;
    const text = (key: string) => typeof row[key] === 'string' ? row[key] as string : '';
    const list = (key: string) => Array.isArray(row[key])
        ? (row[key] as unknown[]).filter((item): item is string => typeof item === 'string' && !!item)
        : undefined;
    const slug = (key: string) => text(key).toLowerCase().replace(/_/g, '-');
    const id = text('id');
    const name = text('name');
    const sku = text('productCode') || text('sku');
    // MISC-001 is the placeholder line used for manual invoices, never a product to sell
    if (!id || !name || !sku || sku === 'MISC-001' || row.isActive === false) return;
    const known = products.find(product => product.sku === sku);
    if ((slug('brand') || known?.brand) !== brand) return;
    const rawPrice = row.price;
    const convertedPrice = (typeof rawPrice === 'number' || (typeof rawPrice === 'string' && rawPrice.trim()))
        ? Number(rawPrice) : NaN;
    const images = (list('images') || []).filter(image => /^(https?:\/\/|\/(?!\/))/.test(image) && !image.startsWith('/images/products/'));
    const colors = list('colors');
    const moq = typeof row.moq === 'number' && row.moq > 0 ? row.moq : known?.moq || 1;
    return {
        id, name, sku,
        brand,
        category: (slug('category') || known?.category || 'decorative') as Product['category'],
        finish: (slug('finish') || known?.finish || 'matte') as Product['finish'],
        texture: text('texture') || known?.texture || '',
        thickness: text('thickness') || known?.thickness || '',
        sheetSize: text('sheetSize') || known?.sheetSize || '',
        applications: list('applications') || known?.applications || [],
        price: row.isPriceOnRequest === true ? null : Number.isFinite(convertedPrice) ? convertedPrice : null,
        moq,
        hsnCode: text('hsnCode') || known?.hsnCode || '',
        description: text('description') || known?.description || '',
        technicalSpecs: row.technicalSpecs && typeof row.technicalSpecs === 'object' && !Array.isArray(row.technicalSpecs)
            ? Object.fromEntries(Object.entries(row.technicalSpecs).filter(([, item]) => typeof item === 'string')) as Record<string, string>
            : known?.technicalSpecs || {},
        images: images.length ? images : known?.images || [],
        colors: colors?.length ? colors : known?.colors || ['#d8c9b9'],
        inStock: typeof row.stockQuantity === 'number' ? row.stockQuantity >= moq : row.inStock !== false,
        featured: Boolean(row.isFeatured ?? row.featured ?? known?.featured),
        bestseller: Boolean(row.isBestseller ?? row.bestseller ?? known?.bestseller),
        emotionTags: list('emotionTags') || known?.emotionTags,
        usageHints: list('usageHints') || known?.usageHints,
    };
}

export function storefrontProducts(rows: unknown, brand: Product['brand'] = gattani.id): Product[] {
    return Array.isArray(rows) ? rows.map(row => storefrontProduct(row, brand)).filter((product): product is Product => !!product) : [];
}

export function quoteFor(product: Product): string {
    return `${gattaniQuotePath}&${new URLSearchParams({ product: `${product.name} (${product.sku})` })}`;
}

export function canOrder(product: Product): boolean {
    return product.inStock && product.price !== null && product.price > 0;
}

/** "1 sheet", "10 sheets" */
export const sheetCount = (count: number) => `${count} ${count === 1 ? 'sheet' : 'sheets'}`;

export function cartEntry(product: Product, quantity = product.moq) {
    return {
        productId: product.id, sku: product.sku, name: product.name,
        color: product.colors[0], image: product.images[0], price: product.price ?? 0,
        moq: product.moq, quantity,
    };
}
