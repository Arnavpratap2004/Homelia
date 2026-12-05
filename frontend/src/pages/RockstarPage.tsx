import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { productsApi } from '../api';
import ProductCard from '../components/ProductCard';
import CataloguePreviewDialog, { openCataloguePreview } from '../components/ui/CataloguePreviewDialog';
import type { ExpandableCardItem } from '../components/ui/ExpandableCards';
import { getProductsByBrand } from '../data/products';
import { rockstarCatalogues, rockstarCollections, rockstarImage, rockstarQuotePath, rockstarShopPath } from '../data/rockstar';
import { highPriority, storefrontProducts } from '../data/storefront';
import './RockstarPage.css';

const sections = [
    ['rockstar-collections', 'Collections'],
    ['rockstar-featured', 'Featured finishes'],
    ['rockstar-catalogues', 'Catalogues'],
    ['rockstar-pricing', 'Project pricing'],
] as const;
const stats = [['15+', 'Years of innovation'], ['300+', 'Designs'], [String(rockstarCatalogues.length), 'Catalogues'], ['100+', 'Dealer partners']];
const featuredSeed = getProductsByBrand('rockstar').slice(0, 4);
const concreteSku = 'ROC-UC-001';
const pdfs = rockstarCatalogues.filter(book => book.hasPdf);

function RockstarCatalogueShelf() {
    const [active, setActive] = useState<ExpandableCardItem | null>(null);
    const close = useCallback(() => setActive(null), []);
    return (
        <section id="rockstar-catalogues" className="rs-section rs-library" aria-labelledby="rs-library-title">
            <header className="rs-wrap rs-library-head">
                <h2 id="rs-library-title">Rockstar catalogues</h2>
                <p>Choose a book to preview the PDF.</p>
            </header>
            <div className="rs-shelf">
                {rockstarCatalogues.map(book => (
                    <article className="rs-book" key={book.id}>
                        {book.hasPdf ? (
                            <a className="rs-book-image" href={book.ctaLink} onClick={event => openCataloguePreview(event, book, setActive)} aria-label={`Open ${book.title} PDF`}>
                                <img src={book.thumbnail} alt="" loading="lazy" decoding="async" />
                            </a>
                        ) : (
                            <Link className="rs-book-image" to={book.ctaLink} aria-label={`Ask for the ${book.title} catalogue`}><img src={book.thumbnail} alt="" loading="lazy" decoding="async" /></Link>
                        )}
                        <div className="rs-book-copy">
                            <h3>{book.title}</h3>
                            <p>{book.description}</p>
                            {book.hasPdf ? <a className="rs-book-link" href={book.ctaLink} onClick={event => openCataloguePreview(event, book, setActive)} aria-label={`Preview ${book.title} catalogue`}>Preview PDF <ArrowRight size={19} aria-hidden="true" /></a>
                                : <Link className="rs-book-link" to={book.ctaLink} aria-label={`Request ${book.title} catalogue`}>Request catalogue <ArrowRight size={19} aria-hidden="true" /></Link>}
                        </div>
                    </article>
                ))}
            </div>
            {active && <CataloguePreviewDialog book={active} books={pdfs} onClose={close} onSwitch={setActive} />}
        </section>
    );
}

export default function RockstarPage() {
    const { hash } = useLocation();
    const jumpNav = useRef<HTMLElement>(null);
    const [activeSection, setActiveSection] = useState('');
    const [featured, setFeatured] = useState(featuredSeed);
    const concrete = featured.find(product => product.sku === concreteSku);
    const concretePath = concrete ? `/product/${concrete.id}` : `${rockstarShopPath}&q=${concreteSku}`;
    const thickness = concrete?.thickness.replace(/(\d)\s*mm$/i, '$1 mm') || '1 mm';

    useEffect(() => {
        let cancelled = false;
        productsApi.list({ brand: 'ROCKSTAR', limit: 100 }).then(response => {
            if (cancelled || !response.success) return;
            const live = storefrontProducts(response.data).filter(product => product.brand === 'rockstar');
            if (!live.length) return;
            const bySku = new Map(live.map(product => [product.sku, product]));
            const matches = featuredSeed.flatMap(({ sku }) => {
                const product = bySku.get(sku);
                return product ? [product] : [];
            });
            const extras = live.filter(product => !matches.includes(product)).sort((a, b) => Number(b.featured) - Number(a.featured));
            setFeatured([...matches, ...extras].slice(0, 4));
        }).catch(() => { /* Keep the local selection when the product service is unavailable. */ });
        return () => { cancelled = true; };
    }, []);

    useLayoutEffect(() => {
        const id = hash.slice(1);
        if (sections.some(([section]) => section === id)) document.getElementById(id)?.scrollIntoView({ block: 'start' });
    }, [hash]);

    useEffect(() => {
        const anchors = sections.map(([id]) => document.getElementById(id));
        let frame = 0;
        function update() {
            frame = 0;
            const nav = jumpNav.current;
            if (!nav) return;
            const { top, bottom } = nav.getBoundingClientRect();
            if (top > parseFloat(getComputedStyle(nav).top) + 2) {
                setActiveSection('');
                return;
            }
            let current = '';
            for (const anchor of anchors) {
                if (anchor && anchor.getBoundingClientRect().top <= bottom + 6) current = anchor.id;
            }
            const last = anchors[anchors.length - 1];
            if (last && last.getBoundingClientRect().top < window.innerHeight && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) current = last.id;
            setActiveSection(current);
        }
        function schedule() { if (!frame) frame = requestAnimationFrame(update); }
        schedule();
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        return () => {
            window.removeEventListener('scroll', schedule);
            window.removeEventListener('resize', schedule);
            cancelAnimationFrame(frame);
        };
    }, []);

    return (
        <div className="rs-page">
            <section className="rs-hero" aria-labelledby="rs-title">
                <div className="rs-hero-copy">
                    <nav className="rs-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><span>Brands</span><span aria-hidden="true">/</span><span aria-current="page">Rockstar</span></nav>
                    <h1 id="rs-title">Rockstar <span>Laminates</span></h1>
                    <p>Explore concrete textures, satin blacks, brushed bronze and warm teak for contemporary interiors.</p>
                    <div className="rs-hero-actions">
                        <a href="#rockstar-collections" className="rs-button rs-button-light">Explore finishes <ArrowRight size={19} aria-hidden="true" /></a>
                        <Link to={rockstarQuotePath} className="rs-hero-quote">Request a quote</Link>
                    </div>
                </div>
                <div className="rs-hero-media">
                    <img src={rockstarImage('concrete-kitchen')} alt="Sunlit concrete kitchen island with charcoal cabinets and brushed bronze panelling" width="965" height="648" {...highPriority} />
                    <Link to={concretePath} className="rs-hotspot">
                        <strong>{concrete?.name || 'Urban Concrete Grey'}</strong>
                        <span>Textured concrete · {thickness}</span>
                    </Link>
                </div>
            </section>
            <section className="rs-stat-band" aria-label="Rockstar at a glance">
                <dl className="rs-wrap rs-stats">{stats.map(([value, label]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            </section>

            <nav className="rs-jump" aria-label="Rockstar sections" ref={jumpNav}>
                <ul className="rs-wrap">{sections.map(([id, title]) => <li key={id}><a href={`#${id}`} aria-current={activeSection === id ? 'location' : undefined}>{title}</a></li>)}</ul>
            </nav>

            <section id="rockstar-collections" className="rs-wrap rs-section rs-collections" aria-labelledby="rs-collections-title">
                <h2 id="rs-collections-title">Explore by collection</h2>
                <div className="rs-collection-grid">
                    {rockstarCollections.map(collection => (
                        <Link to={`${rockstarShopPath}&rockstarCollection=${collection.id}`} className="rs-collection" key={collection.id}>
                            <img src={rockstarImage(`collection-${collection.id}`)} alt="" loading="lazy" decoding="async" />
                            <div className="rs-collection-label"><div><h3>{collection.title}</h3><p>{collection.description}</p></div><ArrowRight size={20} aria-hidden="true" /></div>
                        </Link>
                    ))}
                </div>
            </section>

            <section id="rockstar-featured" className="rs-wrap rs-section rs-featured" aria-labelledby="rs-featured-title">
                <header className="rs-featured-head">
                    <div><h2 id="rs-featured-title">Featured from Rockstar</h2><p>Handpicked textures and finishes loved by architects and designers</p></div>
                    <Link to={rockstarShopPath} className="rs-button rs-button-outline">View all products <ArrowRight size={19} aria-hidden="true" /></Link>
                </header>
                <div className="rs-featured-grid">{featured.map(product => <ProductCard product={product} presentation="brand-feature" key={product.id} />)}</div>
            </section>

            <RockstarCatalogueShelf />

            <section id="rockstar-pricing" className="rs-section rs-pricing" aria-labelledby="rs-pricing-title">
                <div className="rs-pricing-copy">
                    <h2 id="rs-pricing-title">Request a Rockstar quote</h2>
                    <p>Share your finishes and sheet quantities for project pricing. Our Patna team aims to reply within 24 hours.</p>
                    <Link to={rockstarQuotePath} className="rs-button rs-button-wine">Request a Rockstar quote <ArrowRight size={20} aria-hidden="true" /></Link>
                </div>
                <img className="rs-pricing-photo" src={rockstarImage('pricing-studio')} alt="Concrete, bronze, satin black and teak laminate samples beside a drawing" width="865" height="375" loading="lazy" decoding="async" />
            </section>
        </div>
    );
}
