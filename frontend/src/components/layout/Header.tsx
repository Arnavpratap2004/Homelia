import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, matchPath, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ChevronDown, Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useSaved } from '../../context/SavedContext';
import { useAuth } from '../../context/AuthContext';
import { productsApi } from '../../api';
import { gattani, gattaniQuotePath } from '../../data/gattani';
import { brands, productBrandName, type Product } from '../../data/products';
import { isNarrowingQuery, popularSearches, searchProducts } from '../../data/search';
import { editorialImage, storefrontProducts, wishlistPath } from '../../data/storefront';
import './Header.css';

function Header() {
    const location = useLocation();
    const navigate = useNavigate();
    const isCatalog = Boolean(matchPath('/catalog', location.pathname));
    const isGattaniPage = Boolean(matchPath(gattani.path, location.pathname));
    const quotePath = isGattaniPage ? gattaniQuotePath : '/request-quote';
    const isWishlist = isCatalog && new URLSearchParams(location.search).get('saved') === '1';
    const { itemCount } = useCart();
    const { saved } = useSaved();
    const { isAuthenticated, user } = useAuth();
    const [brandsOpen, setBrandsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [searchable, setSearchable] = useState<Product[]>([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const brandMenu = useRef<HTMLLIElement>(null);
    const brandButton = useRef<HTMLButtonElement>(null);
    const searchDialog = useRef<HTMLDialogElement>(null);
    const searchInput = useRef<HTMLInputElement>(null);
    const navDialog = useRef<HTMLDialogElement>(null);
    const matches = useMemo(() => (isNarrowingQuery(query) ? searchProducts(searchable, query) : []), [query, searchable]);
    const profile = !isAuthenticated ? '/login' : user?.role === 'ADMIN' ? '/admin' : user?.role === 'DEALER' ? '/dealer' : '/dashboard';

    useEffect(() => {
        setBrandsOpen(false);
        searchDialog.current?.close();
        navDialog.current?.close();
    }, [location]);

    useEffect(() => {
        if (!brandsOpen) return;
        const closeOutside = (event: PointerEvent) => {
            if (event.target instanceof Node && !brandMenu.current?.contains(event.target)) setBrandsOpen(false);
        };
        document.addEventListener('pointerdown', closeOutside);
        return () => document.removeEventListener('pointerdown', closeOutside);
    }, [brandsOpen]);

    const openSearch = () => {
        setBrandsOpen(false);
        setQuery(location.pathname === '/catalog' ? new URLSearchParams(location.search).get('q') || '' : '');
        searchDialog.current?.showModal();
        searchInput.current?.focus();
        if (!searchable.length && !searchLoading) {
            setSearchLoading(true);
            productsApi.list({ brand: gattani.apiBrand, limit: 100 })
                .then(response => { if (response.success) setSearchable(storefrontProducts(response.data)); })
                .catch(() => { /* Shoppers can still submit a catalogue search. */ })
                .finally(() => setSearchLoading(false));
        }
    };
    const submitSearch = (event: FormEvent) => {
        event.preventDefault();
        const q = query.trim();
        searchDialog.current?.close();
        navigate(q ? `/catalog?${new URLSearchParams({ q })}` : '/catalog');
    };

    return (
        <header className={`store-header${isGattaniPage ? ' store-header--gattani' : ''}`}>
            <a className="store-skip" href="#main-content">Skip to content</a>
            <div className="store-header-row store-wrap">
                <Link to="/" className="store-logo" aria-label="Homelia home">
                    {isGattaniPage ? <span className="store-gattani-wordmark">Homelia</span> : <img src={editorialImage('homelia-wordmark')} alt="Homelia" width="160" height="70" />}
                </Link>
                <nav className="store-nav" aria-label="Main navigation">
                    <ul>
                        <li><Link to="/catalog" aria-current={isCatalog && !isWishlist ? 'page' : undefined}>{isGattaniPage ? 'Collections' : 'Laminates'}</Link></li>
                        <li ref={brandMenu} onBlur={event => {
                            if (!event.currentTarget.contains(event.relatedTarget)) setBrandsOpen(false);
                        }} onKeyDown={event => {
                            if (event.key === 'Escape' && brandsOpen) {
                                setBrandsOpen(false);
                                brandButton.current?.focus();
                            }
                        }}>
                            <button ref={brandButton} type="button" data-current={location.pathname.startsWith('/brands/') || undefined} aria-expanded={brandsOpen} aria-controls="store-brand-links" onClick={() => setBrandsOpen(open => !open)}>
                                Brands <ChevronDown size={17} strokeWidth={1.5} />
                            </button>
                            <ul className="store-brand-menu" id="store-brand-links" hidden={!brandsOpen}>
                                {brands.map(brand => <li key={brand.id}><NavLink to={`/brands/${brand.id}`}>{brand.name}</NavLink></li>)}
                            </ul>
                        </li>
                        <li><NavLink to="/bulk-order">Bulk orders</NavLink></li>
                        <li><NavLink to="/contact">Contact</NavLink></li>
                    </ul>
                </nav>
                <div className="store-actions">
                    <button type="button" className="store-icon" aria-label="Search" aria-haspopup="dialog" onClick={openSearch}><Search /></button>
                    <Link to={wishlistPath} className="store-icon store-save-nav" aria-current={isWishlist ? 'page' : undefined} aria-label={saved.length ? `Wishlist (${saved.length})` : 'Wishlist'}>
                        <Heart fill={isWishlist ? 'currentColor' : 'none'} />{saved.length > 0 && <span className="store-count" aria-hidden="true">{saved.length}</span>}
                    </Link>
                    <NavLink to="/cart" end className="store-icon" aria-label={itemCount ? `Cart (${itemCount} sheets)` : 'Cart'}>
                        <ShoppingBag />{itemCount > 0 && <span className="store-count" aria-hidden="true">{itemCount > 99 ? '99+' : itemCount}</span>}
                    </NavLink>
                    <Link to={profile} className="store-icon store-account" aria-label="Account"><User /></Link>
                    <div className="store-quote-wrap"><Link to={quotePath} className="store-quote">{isGattaniPage ? <>Get a Quote <ArrowUpRight size={17} aria-hidden="true" /></> : 'Request a quote'}</Link></div>
                    <button type="button" className="store-icon store-mobile-toggle" aria-label="Open menu" aria-haspopup="dialog" onClick={() => navDialog.current?.showModal()}><Menu /></button>
                </div>
            </div>

            <dialog ref={searchDialog} className="store-dialog store-search" aria-labelledby="store-search-title" onClick={event => {
                if (event.target === event.currentTarget) searchDialog.current?.close();
            }}>
                <div className="store-dialog-content">
                    <button type="button" className="store-icon store-dialog-close" aria-label="Close search" onClick={() => searchDialog.current?.close()}><X /></button>
                    <h2 id="store-search-title">Find your finish</h2>
                    <form onSubmit={submitSearch} role="search" className="store-search-form">
                        <label className="sr-only" htmlFor="store-search-query">Search laminates</label>
                        <input ref={searchInput} id="store-search-query" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try walnut, marble or kitchen" autoComplete="off" aria-describedby="store-search-status" />
                        <button className="store-icon" type="submit" aria-label="Search laminates"><ArrowRight /></button>
                    </form>
                    <p id="store-search-status" className="sr-only" role="status">{isNarrowingQuery(query) ? `${matches.length} ${matches.length === 1 ? 'laminate matches' : 'laminates match'}` : ''}</p>
                    {matches.length > 0 ? (
                        <>
                            <ul className="store-search-results" aria-label="Matching laminates">
                                {matches.slice(0, 5).map(product => (
                                    <li key={product.id}><Link to={`/product/${product.id}`}>
                                        <span className="store-search-swatch" style={{ background: product.colors[0] }} aria-hidden="true" />
                                        <span><strong>{product.name}</strong><small>{productBrandName(product.brand)} · {product.texture}</small></span>
                                    </Link></li>
                                ))}
                            </ul>
                            <Link to={`/catalog?${new URLSearchParams({ q: query.trim() })}`} className="store-search-all">See all {matches.length} {matches.length === 1 ? 'result' : 'results'} <ArrowRight size={16} aria-hidden="true" /></Link>
                        </>
                    ) : searchLoading && isNarrowingQuery(query) ? <p role="status">Looking for Gattani finishes…</p> : (
                        <p>{isNarrowingQuery(query) ? <>No laminate matches “{query.trim()}”. Try </> : 'Popular: '}
                            {popularSearches.slice(0, 4).map((term, index) => <span key={term}>{index > 0 && ', '}<Link to={`/catalog?q=${encodeURIComponent(term.toLowerCase())}`}>{term.toLowerCase()}</Link></span>)}.
                        </p>
                    )}
                </div>
            </dialog>

            <dialog ref={navDialog} className="store-dialog store-mobile-nav" aria-labelledby="store-menu-title" onClick={event => {
                if (event.target === event.currentTarget) navDialog.current?.close();
            }}>
                <div className="store-dialog-content">
                    <button type="button" className="store-icon store-dialog-close" aria-label="Close menu" onClick={() => navDialog.current?.close()}><X /></button>
                    <h2 id="store-menu-title">Explore Homelia</h2>
                    <nav aria-label="Mobile navigation">
                        <Link to="/catalog">All laminates</Link>
                        {brands.map(brand => <Link key={brand.id} to={`/brands/${brand.id}`}>{brand.name}</Link>)}
                        <Link to="/sample-order">Order samples</Link>
                        <Link to="/bulk-order">Bulk orders</Link>
                        <Link to={wishlistPath} aria-current={isWishlist ? 'page' : undefined}>Wishlist{saved.length > 0 ? ` (${saved.length})` : ''}</Link>
                        <Link to={profile}>Account</Link>
                        <Link to="/contact">Contact</Link>
                    </nav>
                    <Link to={quotePath} className="store-quote">Request a quote <ArrowRight size={17} /></Link>
                </div>
            </dialog>
        </header>
    );
}

export default Header;
