import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { productsApi } from '../api';
import ProductCard from '../components/ProductCard';
import { brands, categories, products as seedProducts, type Product } from '../data/products';
import { editorialImage, highPriority, matchesTexture, moods, storefrontProducts, textureGroups } from '../data/storefront';
import { durianCollections } from '../data/durian';
import { rockstarCollections } from '../data/rockstar';
import CatalogFilters, { catalogBrandName, catalogFinishes, type CatalogFilterState } from './CatalogFilters';
import Wishlist from './Wishlist';
import { isNarrowingQuery, popularSearches, searchProducts } from '../data/search';
import './Catalog.css';

const batchSize = 24;
const sortOptions = [
    { id: 'featured', label: 'Featured' }, { id: 'price-low', label: 'Price: low to high' },
    { id: 'price-high', label: 'Price: high to low' }, { id: 'name', label: 'Name: A to Z' },
];
const openingSkus = new Map(['DUR-WG-001', 'DUR-WG-002', 'DUR-HG-001'].map((sku, index) => [sku, index]));
const catalogImages: Record<string, string> = {
    '/editorial/rockstar/finish-bronze.webp': editorialImage('catalog/bronze'),
    '/editorial/rockstar/finish-teak.webp': editorialImage('catalog/teak'),
};

function readFilters(params: URLSearchParams): CatalogFilterState {
    const selection = [...new Set(params.getAll('brand'))].filter(value => brands.some(brand => brand.id === value));
    return {
        category: categories.find(item => item.id === params.get('category'))?.id || '',
        brands: selection,
        finishes: [...new Set(params.getAll('finish'))].filter(value => catalogFinishes.some(finish => finish.value === value)),
        mood: moods.find(item => item.id === params.get('mood'))?.id || '',
        texture: textureGroups.find(item => item.id === params.get('texture'))?.id || '',
        durianCollection: selection.length === 1 && selection[0] === 'durian' ? durianCollections.find(item => item.id === params.get('durianCollection'))?.id || '' : '',
        rockstarCollection: selection.length === 1 && selection[0] === 'rockstar' ? rockstarCollections.find(item => item.id === params.get('rockstarCollection'))?.id || '' : '',
    };
}

const filterKeys = ['category', 'brand', 'finish', 'mood', 'texture', 'durianCollection', 'rockstarCollection'] as const;
type FilterKey = (typeof filterKeys)[number];

function ExploreCatalog() {
    const [params, setParams] = useSearchParams();
    const latestParams = useRef(params);
    useLayoutEffect(() => { latestParams.current = params; }, [params]);
    const [liveProducts, setLiveProducts] = useState<Product[] | null>(null);
    const [loading, setLoading] = useState(true);
    const [visibleCount, setVisibleCount] = useState(batchSize);
    const [filtersOpen, setFiltersOpen] = useState(false);
    const filterTrigger = useRef<HTMLButtonElement>(null);
    const searchInput = useRef<HTMLInputElement>(null);
    const filters = useMemo(() => readFilters(params), [params]);
    const category = categories.find(item => item.id === filters.category);
    const texture = textureGroups.find(group => group.id === filters.texture);
    const mood = moods.find(item => item.id === filters.mood);
    const durian = durianCollections.find(item => item.id === filters.durianCollection);
    const rockstar = rockstarCollections.find(item => item.id === filters.rockstarCollection);
    const collection = durian || rockstar;
    const q = params.get('q') || '';
    const sort = sortOptions.find(option => option.id === params.get('sort'))?.id || 'featured';
    const source = liveProducts?.length ? liveProducts : seedProducts;

    useEffect(() => {
        let cancelled = false;
        async function loadProducts() {
            try {
                let page = 1;
                const loaded = new Map<string, Product>();
                let hasNext = true;
                while (!cancelled && hasNext) {
                    const response = await productsApi.list({ page, limit: 100 });
                    if (!response.success || !Array.isArray(response.data) || cancelled) break;
                    storefrontProducts(response.data).forEach(product => loaded.set(product.id, product));
                    setLiveProducts([...loaded.values()]);
                    hasNext = response.pagination?.hasNext === true && response.data.length > 0;
                    page += 1;
                }
            } catch { /* Keep the locally available selection if the catalogue service is offline. */ }
            finally { if (!cancelled) setLoading(false); }
        }
        void loadProducts();
        return () => { cancelled = true; };
    }, []);

    const narrowing = isNarrowingQuery(q);
    const results = useMemo(() => {
        const filtered = source.filter(product => {
            const text = [product.name, product.sku, product.texture, product.finish, product.brand, ...(product.emotionTags || [])].join(' ');
            return (!category || product.category === category.id) && (!filters.brands.length || filters.brands.includes(product.brand))
                && (!filters.finishes.length || filters.finishes.includes(product.finish)) && (!mood || mood.match.test(text))
                && (!collection || collection.matches(product)) && (!texture || matchesTexture(product, texture));
        });
        const matched = searchProducts(filtered, q);
        // A real search keeps its best matches first unless the shopper picks another order
        if (narrowing && sort === 'featured') return matched;
        return [...matched].sort((a, b) => {
            if (sort === 'name') return a.name.localeCompare(b.name);
            if (sort === 'price-low' || sort === 'price-high') {
                if (a.price === null || b.price === null) return Number(a.price === null) - Number(b.price === null);
                return sort === 'price-low' ? a.price - b.price : b.price - a.price;
            }
            return (openingSkus.get(a.sku) ?? openingSkus.size) - (openingSkus.get(b.sku) ?? openingSkus.size)
                || Number(b.featured) - Number(a.featured);
        });
    }, [source, q, narrowing, category, filters, mood, sort, collection, texture]);

    useEffect(() => { setVisibleCount(batchSize); }, [params]);

    function commitParams(next: URLSearchParams, replace = false) {
        // Keep consecutive toolbar actions in sync even before the router commits a render.
        latestParams.current = next;
        setParams(next, { replace });
    }

    function update(key: 'q' | 'sort', value: string, replace = false) {
        const next = new URLSearchParams(latestParams.current);
        if (value) next.set(key, value);
        else next.delete(key);
        commitParams(next, replace);
    }

    function applyFilters(draft: CatalogFilterState) {
        const next = new URLSearchParams(latestParams.current);
        filterKeys.forEach(key => next.delete(key));
        draft.brands.forEach(brand => next.append('brand', brand));
        draft.finishes.forEach(finish => next.append('finish', finish));
        if (draft.category) next.set('category', draft.category);
        if (draft.mood) next.set('mood', draft.mood);
        if (draft.texture) next.set('texture', draft.texture);
        if (draft.brands.length === 1 && draft.brands[0] === 'durian' && draft.durianCollection) next.set('durianCollection', draft.durianCollection);
        if (draft.brands.length === 1 && draft.brands[0] === 'rockstar' && draft.rockstarCollection) next.set('rockstarCollection', draft.rockstarCollection);
        commitParams(next);
        setFiltersOpen(false);
    }

    function removeFilter(key: FilterKey, value: string) {
        const next = new URLSearchParams(latestParams.current);
        next.delete(key, value);
        if (key === 'brand' && value === 'durian') next.delete('durianCollection');
        if (key === 'brand' && value === 'rockstar') next.delete('rockstarCollection');
        commitParams(next);
        filterTrigger.current?.focus({ preventScroll: true });
    }

    function clearFilters(clearSearch = false) {
        const next = new URLSearchParams(latestParams.current);
        filterKeys.forEach(key => next.delete(key));
        if (clearSearch) next.delete('q');
        commitParams(next);
        (clearSearch ? searchInput : filterTrigger).current?.focus();
    }

    const linkedFilters = [
        ...(durian ? [{ key: 'durianCollection' as const, label: durian.title, value: durian.id }] : []),
        ...(rockstar ? [{ key: 'rockstarCollection' as const, label: rockstar.title, value: rockstar.id }] : []),
        ...(texture ? [{ key: 'texture' as const, label: texture.label, value: texture.id }] : []),
    ];
    const chips: { key: FilterKey; label: string; value: string }[] = [
        ...linkedFilters,
        ...(category ? [{ key: 'category' as const, label: category.name, value: category.id }] : []),
        ...filters.brands.map(brand => ({ key: 'brand' as const, label: catalogBrandName(brand), value: brand })),
        ...catalogFinishes.filter(finish => filters.finishes.includes(finish.value)).map(finish => ({ key: 'finish' as const, ...finish })),
        ...(mood ? [{ key: 'mood' as const, label: mood.title, value: mood.id }] : []),
    ];
    const title = collection ? `${durian ? 'Durian' : 'Rockstar'} ${collection.title}` : mood?.title || texture?.label || category?.name || 'Explore laminates';

    return (
        <div className="store-catalog">
            <div className="catalog-hero">
                <div className="catalog-hero-art"><img src={editorialImage('catalog/laminate-study')} width={1020} height={233} alt="" {...highPriority} decoding="async" /></div>
                <div className="catalog-wrap catalog-hero-copy">
                    <nav aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Laminates</span></nav>
                    <h1>{title}</h1>
                    <p>Browse finishes from Durian and Rockstar.</p>
                </div>
            </div>
            <div className="catalog-wrap store-catalog-body">
                <div className="catalog-toolbar">
                    <label className="catalog-search">
                        <span className="sr-only">Search laminates</span><Search size={22} strokeWidth={1.7} aria-hidden="true" />
                        <input ref={searchInput} type="search" placeholder="Search woodgrain, marble, kitchen…" value={q} onChange={event => update('q', event.target.value, true)} />
                    </label>
                    <button ref={filterTrigger} type="button" className="catalog-filter-toggle" aria-haspopup="dialog" onClick={() => setFiltersOpen(true)}>
                        <SlidersHorizontal size={22} strokeWidth={1.7} aria-hidden="true" />Filters{chips.length > 0 && <span className="catalog-filter-count">{chips.length}</span>}
                    </button>
                    <p className="catalog-count" role="status">{loading && !results.length ? 'Loading laminates…' : `${results.length} ${results.length === 1 ? 'laminate' : 'laminates'}`}</p>
                    <label className="catalog-sort">Sort by<span className="catalog-select">
                        <select value={sort} onChange={event => update('sort', event.target.value === 'featured' ? '' : event.target.value)}>
                            {sortOptions.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
                        </select><ChevronDown size={17} aria-hidden="true" />
                    </span></label>
                </div>
                {q.trim() && !narrowing && <p className="catalog-search-note">Mica and sunmica are other names for laminates, so every finish is shown. Try a colour, texture or room such as <em>walnut</em>, <em>marble</em> or <em>kitchen</em>.</p>}
                {chips.length > 0 && <div className="catalog-chips catalog-applied" role="group" aria-label="Applied filters">
                    {chips.map(chip => <button type="button" key={`${chip.key}-${chip.value}`} aria-label={`Remove ${chip.label} filter`}
                        onClick={() => removeFilter(chip.key, chip.value)}>{chip.label}<X size={15} aria-hidden="true" /></button>)}
                    <button type="button" className="catalog-filter-clear" onClick={() => clearFilters()}>Clear filters</button>
                </div>}
                {results.length ? (
                    <section aria-label="Laminate results">
                        <h2 className="sr-only">Laminate results</h2>
                        <div className="store-catalog-grid">{results.slice(0, visibleCount).map((product, index) => (
                            <ProductCard key={product.id} product={product} presentation="catalog" imageSrc={catalogImages[product.images[0]]} eagerImage={index < 3} />
                        ))}</div>
                    </section>
                ) : !loading && (
                    <div className="store-catalog-empty">
                        <Search size={29} strokeWidth={1.4} aria-hidden="true" />
                        <h2>No matching laminates</h2>
                        <p>{q.trim() ? <>Nothing matches “{q.trim()}”. Try a popular search, or ask us to help find a finish.</> : 'Try a different filter, or ask us to help find a finish.'}</p>
                        <ul className="catalog-chips catalog-suggestions" aria-label="Popular searches">
                            {popularSearches.map(term => <li key={term}><button type="button" onClick={() => {
                                const next = new URLSearchParams(latestParams.current);
                                filterKeys.forEach(key => next.delete(key));
                                next.set('q', term.toLowerCase());
                                commitParams(next);
                            }}>{term}</button></li>)}
                        </ul>
                        <div>
                            {(q || chips.length > 0) && <button className="editorial-link" type="button" onClick={() => clearFilters(true)}>Clear search and filters</button>}
                            <Link to="/contact" className="editorial-link">Contact us <ArrowRight size={18} aria-hidden="true" /></Link>
                        </div>
                    </div>
                )}
                {results.length > visibleCount && <button type="button" className="btn btn-outline store-catalog-more" onClick={() => setVisibleCount(count => count + batchSize)}>Show more laminates</button>}
            </div>
            {filtersOpen && <CatalogFilters current={filters} linkedFilters={linkedFilters}
                showMetallic={filters.finishes.includes('metallic') || source.some(product => product.finish === 'metallic')}
                onApply={applyFilters} onClose={() => setFiltersOpen(false)} />}
        </div>
    );
}

export default function Catalog() {
    const [params] = useSearchParams();
    return params.get('saved') === '1' ? <Wishlist /> : <ExploreCatalog />;
}
