import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Heart, Search, ShoppingBag, SlidersHorizontal } from 'lucide-react';
import { ProductImage } from '../components/ProductCard';
import { useCart } from '../context/CartContext';
import { useSaved } from '../context/SavedContext';
import { brands, categories, finishOptions, formatPrice, products, type Product } from '../data/products';
import { canOrder, cartEntry, editorialImage, highPriority, matchesTexture, moods, quoteFor, textureGroups } from '../data/storefront';
import './Basket.css';
import './Wishlist.css';

const starterSkus = ['DUR-WG-001', 'DUR-WG-002', 'DUR-ST-001'];
const suggestions = products.filter(product => starterSkus.includes(product.sku));
const filterKeys = ['brand', 'texture', 'finish', 'category', 'mood'] as const;
const finishLabel = (finish: Product['finish']) => finishOptions.find(option => option.value === finish)?.label ?? finish.replace(/^./, char => char.toUpperCase());
const brandLabel = (brand: Product['brand']) => brand === 'durian' ? 'Durian' : 'Rockstar';

function WishlistCard({ product, onRemove }: { product: Product; onRemove: () => void }) {
    const { addToCart, isInCart } = useCart();
    const inCart = isInCart(product.id);
    const cartLink = useRef<HTMLAnchorElement>(null);
    const focusCart = useRef(false);
    const [announcement, setAnnouncement] = useState('');
    const productPath = `/product/${product.id}`;
    const sheets = product.moq === 1 ? 'sheet' : 'sheets';

    useEffect(() => {
        if (inCart && focusCart.current) {
            cartLink.current?.focus();
            focusCart.current = false;
        }
    }, [inCart]);

    return (
        <article className="wishlist-card">
            <div className="wishlist-card-visual">
                <Link to={productPath} className="wishlist-card-image" aria-label={`View ${product.name}`} style={{ backgroundColor: product.colors[0] }}><ProductImage product={product} /></Link>
                <button type="button" className="wishlist-heart" aria-label={`Remove ${product.name} from wishlist`} onClick={onRemove}><Heart size={23} fill="currentColor" aria-hidden="true" /></button>
            </div>
            <h2><Link to={productPath}>{product.name}</Link></h2>
            <p className="wishlist-card-meta">{[brandLabel(product.brand), product.texture, finishLabel(product.finish)].filter(Boolean).join(' · ')}</p>
            <p className="wishlist-card-sku">{product.sku}</p>
            <p className="wishlist-price">{formatPrice(product.price)}{product.price !== null && ' / sheet'}</p>
            <div className="wishlist-purchase">
                {inCart ? (
                    <Link ref={cartLink} to="/cart" className="basket-cta"><Check size={20} aria-hidden="true" /> View cart</Link>
                ) : canOrder(product) ? (
                    <button type="button" className="basket-cta" onClick={() => {
                        focusCart.current = true;
                        addToCart(cartEntry(product));
                        setAnnouncement(`${product.moq} ${sheets} of ${product.name} added to cart.`);
                    }}><ShoppingBag size={21} aria-hidden="true" /> Add {product.moq} {sheets}</button>
                ) : (
                    <Link to={quoteFor(product)} className="basket-cta">Request a quote <ArrowRight size={18} aria-hidden="true" /></Link>
                )}
                <span className="wishlist-moq">Minimum {product.moq} {sheets}</span>
            </div>
            <p className="sr-only" role="status">{announcement}</p>
        </article>
    );
}

export default function Wishlist() {
    const { saved, toggleSaved } = useSaved();
    const [params, setParams] = useSearchParams();
    const [filtersOpen, setFiltersOpen] = useState(() => filterKeys.some(key => !!params.get(key)));
    const [announcement, setAnnouncement] = useState('');
    const heading = useRef<HTMLHeadingElement>(null);
    const cardGrid = useRef<HTMLDivElement>(null);
    const nextFocus = useRef<number | null>(null);
    const q = params.get('q') ?? '';
    const brand = params.get('brand') ?? '';
    const texture = textureGroups.find(group => group.id === params.get('texture'));
    const finish = params.get('finish') ?? '';
    const category = params.get('category') ?? '';
    const mood = moods.find(group => group.id === params.get('mood'));
    const sort = params.get('sort') ?? 'recent';
    const activeFilterCount = filterKeys.filter(key => !!params.get(key)).length;
    const filtered = Boolean(q.trim() || activeFilterCount);

    const results = useMemo(() => {
        const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
        const matches = [...saved].reverse().filter(product => {
            const text = [product.name, product.sku, brandLabel(product.brand), product.texture, finishLabel(product.finish), ...(product.emotionTags ?? [])].join(' ').toLowerCase();
            return (!brand || product.brand === brand) && (!finish || product.finish === finish)
                && (!category || product.category === category) && (!texture || matchesTexture(product, texture))
                && (!mood || mood.match.test(text)) && words.every(word => text.includes(word));
        });
        if (sort === 'name') matches.sort((a, b) => a.name.localeCompare(b.name));
        if (sort === 'price-low' || sort === 'price-high') matches.sort((a, b) => {
            if (a.price === null || b.price === null) return Number(a.price === null) - Number(b.price === null);
            return sort === 'price-high' ? b.price - a.price : a.price - b.price;
        });
        return matches;
    }, [saved, q, brand, finish, category, texture, mood, sort]);

    useEffect(() => {
        if (nextFocus.current === null) return;
        const buttons = cardGrid.current?.querySelectorAll<HTMLButtonElement>('.wishlist-heart');
        const target = buttons?.[Math.min(nextFocus.current, buttons.length - 1)] ?? heading.current;
        target?.focus();
        nextFocus.current = null;
    }, [saved]);

    function update(key: string, value: string) {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        setParams(next, { replace: key === 'q', preventScrollReset: true });
    }

    function clearFilters() {
        const next = new URLSearchParams(params);
        [...filterKeys, 'q'].forEach(key => next.delete(key));
        setParams(next, { preventScrollReset: true });
    }

    return (
        <div className="wishlist-page">
            <div className="basket-wrap wishlist-wrap">
                <nav className="basket-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span aria-current="page">Wishlist</span></nav>
                <p className="sr-only" role="status">{announcement}</p>
                {!saved.length ? (
                    <>
                        <section className="wishlist-empty" aria-labelledby="wishlist-title">
                            <div className="wishlist-empty-art"><img src={editorialImage('basket/wishlist-study')} width="924" height="300" alt="" {...highPriority} /></div>
                            <div className="wishlist-empty-copy">
                                <h1 id="wishlist-title" ref={heading} tabIndex={-1}>No saved finishes yet.</h1>
                                <p>Select the heart on any laminate to save it here.</p>
                                <Link to="/catalog" className="basket-cta basket-cta--primary">Explore laminates <ArrowRight size={19} aria-hidden="true" /></Link>
                            </div>
                        </section>
                        <section className="wishlist-starters" aria-labelledby="wishlist-starters-title">
                            <h2 id="wishlist-starters-title">Save your first finish</h2>
                            <ul>{suggestions.map(product => (
                                <li key={product.id}>
                                    <Link className="wishlist-suggestion" to={`/product/${product.id}`}>
                                        <span className="wishlist-swatch" style={{ backgroundColor: product.colors[0] }}><ProductImage product={product} /></span>
                                        <span><strong>{product.name}</strong><span>{brandLabel(product.brand)} · {finishLabel(product.finish)}</span></span>
                                    </Link>
                                    <button className="wishlist-heart" type="button" aria-label={`Save ${product.name}`} onClick={() => {
                                        nextFocus.current = -1;
                                        toggleSaved(product);
                                        if (filtered) clearFilters();
                                        setAnnouncement(`${product.name} saved to your wishlist.`);
                                    }}><Heart size={25} aria-hidden="true" /></button>
                                </li>
                            ))}</ul>
                        </section>
                    </>
                ) : (
                    <>
                        <div className="wishlist-titlebar">
                            <h1 id="wishlist-title" ref={heading} tabIndex={-1}>Saved finishes</h1>
                            <p className="wishlist-count">{saved.length} saved</p>
                            <Link to="/catalog" className="basket-text-link">Explore laminates <ArrowRight size={19} aria-hidden="true" /></Link>
                        </div>
                        <section className="wishlist-controls" aria-label="Wishlist controls">
                            <div className="wishlist-toolbar">
                                <div className="wishlist-search"><Search size={22} aria-hidden="true" /><label className="sr-only" htmlFor="wishlist-query">Search saved finishes</label><input id="wishlist-query" type="search" placeholder="Search by name, texture or SKU" value={q} onChange={event => update('q', event.target.value)} /></div>
                                <button type="button" className="wishlist-filter-toggle" aria-expanded={filtersOpen} aria-controls="wishlist-filters" onClick={() => setFiltersOpen(open => !open)}><SlidersHorizontal size={22} aria-hidden="true" /> Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</button>
                                <label className="wishlist-sort" htmlFor="wishlist-sort">Sort by<select id="wishlist-sort" value={['recent', 'name', 'price-low', 'price-high'].includes(sort) ? sort : 'recent'} onChange={event => update('sort', event.target.value === 'recent' ? '' : event.target.value)}><option value="recent">Recently saved</option><option value="name">Name: A to Z</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option></select></label>
                            </div>
                            <div className="wishlist-filters" id="wishlist-filters" hidden={!filtersOpen}>
                                <label>Brand<select value={brand} onChange={event => update('brand', event.target.value)}><option value="">All brands</option>{brands.map(item => <option value={item.id} key={item.id}>{brandLabel(item.id)}</option>)}</select></label>
                                <label>Texture<select value={texture?.id ?? ''} onChange={event => update('texture', event.target.value)}><option value="">All textures</option>{textureGroups.map(item => <option value={item.id} key={item.id}>{item.label}</option>)}</select></label>
                                <label>Finish<select value={finish} onChange={event => update('finish', event.target.value)}><option value="">All finishes</option>{finishOptions.map(item => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label>
                                <label>Application<select value={category} onChange={event => update('category', event.target.value)}><option value="">All applications</option>{categories.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
                                <label>Mood<select value={mood?.id ?? ''} onChange={event => update('mood', event.target.value)}><option value="">All moods</option>{moods.map(item => <option value={item.id} key={item.id}>{item.title}</option>)}</select></label>
                            </div>
                            {filtered && <div className="wishlist-filter-summary"><p role="status">Showing {results.length} of {saved.length} saved</p><button type="button" className="basket-text-link" onClick={clearFilters}>Clear search and filters</button></div>}
                        </section>
                        {results.length ? (
                            <div className="wishlist-grid" ref={cardGrid}>
                                {results.map((product, index) => <WishlistCard key={product.id} product={product} onRemove={() => {
                                    nextFocus.current = index;
                                    toggleSaved(product);
                                    setAnnouncement(`${product.name} removed from your wishlist.`);
                                }} />)}
                            </div>
                        ) : (
                            <div className="wishlist-no-results">
                                <Search size={25} aria-hidden="true" />
                                <h2>No matching saved finishes</h2>
                                <p>Try another search or clear your filters to see everything you’ve saved.</p>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}
