import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, matchPath, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useSaved } from '../../context/SavedContext';
import { useAuth } from '../../context/AuthContext';
import { brands } from '../../data/products';
import { editorialImage, wishlistPath } from '../../data/storefront';
import './Header.css';

function Header() {
    const location = useLocation();
    const navigate = useNavigate();
    const isCatalog = Boolean(matchPath('/catalog', location.pathname));
    const isWishlist = isCatalog && new URLSearchParams(location.search).get('saved') === '1';
    const { itemCount } = useCart();
    const { saved } = useSaved();
    const { isAuthenticated, user } = useAuth();
    const [brandsOpen, setBrandsOpen] = useState(false);
    const [query, setQuery] = useState('');
    const brandMenu = useRef<HTMLLIElement>(null);
    const brandButton = useRef<HTMLButtonElement>(null);
    const searchDialog = useRef<HTMLDialogElement>(null);
    const searchInput = useRef<HTMLInputElement>(null);
    const navDialog = useRef<HTMLDialogElement>(null);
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
    };
    const submitSearch = (event: FormEvent) => {
        event.preventDefault();
        const q = query.trim();
        searchDialog.current?.close();
        navigate(q ? `/catalog?${new URLSearchParams({ q })}` : '/catalog');
    };

    return (
        <header className="store-header">
            <a className="store-skip" href="#main-content">Skip to content</a>
            <div className="store-header-row store-wrap">
                <Link to="/" className="store-logo" aria-label="Homelia home">
                    <img src={editorialImage('homelia-wordmark')} alt="Homelia" width="160" height="70" />
                </Link>
                <nav className="store-nav" aria-label="Main navigation">
                    <ul>
                        <li><Link to="/catalog" aria-current={isCatalog && !isWishlist ? 'page' : undefined}>Laminates</Link></li>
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
                    <div className="store-quote-wrap"><Link to="/request-quote" className="store-quote">Request a quote</Link></div>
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
                        <input ref={searchInput} id="store-search-query" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search by name, texture, or SKU" />
                        <button className="store-icon" type="submit" aria-label="Search laminates"><ArrowRight /></button>
                    </form>
                    <p>Try <Link to="/catalog?q=walnut">walnut</Link>, <Link to="/catalog?q=stone">stone</Link>, or <Link to="/catalog?q=matte">matte</Link>.</p>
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
                    <Link to="/request-quote" className="store-quote">Request a quote <ArrowRight size={17} /></Link>
                </div>
            </dialog>
        </header>
    );
}

export default Header;
