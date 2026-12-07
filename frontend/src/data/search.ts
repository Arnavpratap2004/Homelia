import { brands, categories, finishOptions, type Product } from './products';

/*
 * Laminate search used by the catalogue and the header search.
 *
 * Shoppers type the words they use at the counter, not our product fields: "mica", "sunmica",
 * "wooden", "almirah", "marble". Generic words for the product itself match everything, common
 * local words are mapped to the finishes they mean, plurals are folded and one-letter typos in
 * longer words are forgiven. Every remaining word must match for a product to appear.
 */

// Words that just mean "laminate" or describe where/how to buy: they don't narrow the results
const GENERIC = new Set([
    'laminate', 'lamination', 'lam', 'mica', 'mika', 'sunmica', 'sunmika', 'formica', 'sheet', 'hpl', 'board', 'panel',
    'home', 'house', 'interior', 'design', 'designer', 'shop', 'store', 'showroom', 'dealer', 'distributor', 'supplier',
    'buy', 'price', 'rate', 'cost', 'best', 'online', 'near', 'me', 'patna', 'bihar', 'india',
    'in', 'for', 'the', 'and', 'of', 'a', 'with', 'to', 'at',
]);

// Everyday words mapped to the terms our products use
const SYNONYMS: Record<string, string[]> = {
    wood: ['woodgrain', 'wood', 'oak', 'walnut', 'teak'], wooden: ['woodgrain', 'wood', 'oak', 'walnut', 'teak'], grain: ['woodgrain'],
    marble: ['stone', 'marble'], granite: ['stone', 'granite'], slate: ['stone', 'slate'],
    cement: ['concrete'], concrete: ['concrete', 'stone'],
    gloss: ['glossy', 'gloss'], glossy: ['glossy', 'gloss'], shiny: ['glossy', 'gloss', 'metallic'],
    matt: ['matte'], mat: ['matte'], plain: ['solid'], solid: ['solid'],
    almirah: ['wardrobe'], almari: ['wardrobe'], cupboard: ['wardrobe', 'kitchen'], cabinet: ['kitchen', 'wardrobe'], modular: ['kitchen', 'wardrobe'],
    table: ['furniture'], bed: ['furniture', 'bedroom'], sofa: ['furniture'],
    wall: ['wall'], door: ['door'], office: ['office'],
    fire: ['fire'], fireproof: ['fire'], firerated: ['fire'],
    outdoor: ['exterior'], outside: ['exterior'], weather: ['exterior'], facade: ['exterior'],
    metal: ['metallic'], steel: ['metallic'], golden: ['bronze', 'metallic'], gold: ['bronze', 'metallic'],
    cloth: ['fabric'], linen: ['linen', 'fabric'],
    hospital: ['bacterial'], hygiene: ['bacterial'], antibacterial: ['bacterial'],
    washroom: ['compact'], bathroom: ['compact'], toilet: ['compact'], cubicle: ['compact'],
    dark: ['black', 'charcoal', 'walnut', 'midnight'], light: ['white', 'oak', 'natural'],
};

const words = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
// Fold simple plurals so "laminates", "wardrobes" and "kitchens" match their singular
const stem = (word: string) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word);

function withinOneEdit(a: string, b: string) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    let j = 0;
    let edits = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) { i++; j++; continue; }
        if (++edits > 1) return false;
        if (a.length > b.length) i++;
        else if (b.length > a.length) j++;
        else { i++; j++; }
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
}

type Field = { tokens: string[]; text: string; weight: number; loose: boolean };

const brandName = (id: string) => brands.find(brand => brand.id === id)?.name ?? id;
const categoryName = (id: string) => categories.find(category => category.id === id)?.name ?? id;
const finishName = (value: string) => finishOptions.find(option => option.value === value)?.label ?? value;

const fieldCache = new WeakMap<Product, Field[]>();
function fieldsOf(product: Product): Field[] {
    const cached = fieldCache.get(product);
    if (cached) return cached;
    // "loose" fields also match partial words, so typing "roc" or "wal" finds Rockstar or Walnut
    const build = (text: string, weight: number, loose: boolean): Field => ({ tokens: words(text).map(stem), text: text.toLowerCase(), weight, loose });
    const fields = [
        build(product.name, 10, true),
        build(product.sku, 9, true),
        build(brandName(product.brand), 5, true),
        build(product.texture, 5, true),
        build(`${finishName(product.finish)} ${product.finish}`, 4, false),
        build(categoryName(product.category), 4, false),
        build(product.applications.join(' '), 3, false),
        build([...(product.emotionTags || []), ...(product.usageHints || [])].join(' '), 2, false),
        build(product.description, 1, false),
    ];
    fieldCache.set(product, fields);
    return fields;
}

/** Best score for one alternative spelling of a query word against a product, or 0 */
function scoreWord(word: string, product: Product): number {
    let best = 0;
    for (const field of fieldsOf(product)) {
        let score = 0;
        if (field.tokens.includes(word)) score = field.weight * 1.2;
        else if (field.loose && field.tokens.some(token => token.startsWith(word))) score = field.weight;
        else if (field.loose && word.length >= 3 && field.text.includes(word)) score = field.weight * 0.7;
        else if (field.loose && word.length >= 5 && field.tokens.some(token => withinOneEdit(token, word))) score = field.weight * 0.5;
        if (score > best) best = score;
    }
    return best;
}

/** Query words that narrow the results, each with its accepted spellings */
export function searchTerms(query: string): string[][] {
    return words(query)
        .map(stem)
        .filter(word => !GENERIC.has(word))
        .map(word => [...new Set([word, ...(SYNONYMS[word] || [])].map(stem))]);
}

/**
 * Filter and rank products for a query. Returns the products unchanged (in their existing
 * order) when the query is empty or only generic words such as "mica laminates in Patna".
 */
export function searchProducts(products: Product[], query: string): Product[] {
    const terms = searchTerms(query);
    if (!terms.length) return products;
    const scored: { product: Product; score: number; index: number }[] = [];
    products.forEach((product, index) => {
        let total = 0;
        for (const alternatives of terms) {
            const score = Math.max(...alternatives.map(word => scoreWord(word, product)));
            if (!score) return;
            total += score;
        }
        scored.push({ product, score: total, index });
    });
    return scored.sort((a, b) => b.score - a.score || a.index - b.index).map(item => item.product);
}

/** True when the query has words that actually narrow the catalogue */
export const isNarrowingQuery = (query: string) => searchTerms(query).length > 0;

/** Offered when a search is empty or finds nothing, so shoppers have somewhere to go next */
export const popularSearches = ['Woodgrain', 'Marble', 'High gloss', 'Kitchen', 'Wardrobe', 'Exterior'];
