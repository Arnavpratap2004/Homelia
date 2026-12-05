import { useEffect, useLayoutEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { productsApi } from '../api';
import ProductCard from '../components/ProductCard';
import DurianCatalogueLibrary from '../components/ui/DurianCatalogueLibrary';
import { getProductsByBrand } from '../data/products';
import { durianCatalogues, durianCollections, durianImage, durianQuotePath, durianShopPath } from '../data/durian';
import { editorialImage, storefrontProducts } from '../data/storefront';
import './DurianPage.css';

const featuredSeed = getProductsByBrand('durian').slice(0, 4);
const walnutSku = 'DUR-WG-001';
const stats = [
    ['40+', 'Years in laminates'],
    ['500+', 'Unique designs'],
    [String(durianCatalogues.length), 'Catalogues'],
    ['50+', 'Export markets'],
];

export default function DurianPage() {
    const [featured, setFeatured] = useState(featuredSeed);
    const walnut = featured.find(item => item.sku === walnutSku);
    const walnutPath = walnut ? `/product/${walnut.id}` : `${durianShopPath}&q=walnut`;
    const walnutFinish = walnut?.finish || 'matte';
    const thickness = walnut?.thickness.replace(/(\d)\s*mm$/i, '$1 mm') || '1 mm';

    useEffect(() => {
        let cancelled = false;
        productsApi.list({ brand: 'DURIAN', limit: 100 }).then(response => {
            if (cancelled || !response.success) return;
            const live = storefrontProducts(response.data).filter(product => product.brand === 'durian');
            if (!live.length) return;
            const bySku = new Map(live.map(product => [product.sku, product]));
            const matched = featuredSeed.flatMap(({ sku }) => {
                const product = bySku.get(sku);
                return product ? [product] : [];
            });
            const extras = live.filter(product => !matched.includes(product)).sort((a, b) => Number(b.featured) - Number(a.featured));
            setFeatured([...matched, ...extras].slice(0, 4));
        }).catch(() => { /* The storefront can still show the local collection when the API is offline. */ });
        return () => { cancelled = true; };
    }, []);

    useLayoutEffect(() => {
        if (window.location.hash === '#durian-catalogues') document.getElementById('durian-catalogues')?.scrollIntoView();
    }, []);

    return (
        <div className="du-page">
            <div className="du-opening">
                <section className="du-hero" aria-labelledby="du-title">
                    <div className="du-hero-copy">
                        <nav className="du-crumb" aria-label="Breadcrumb">
                            <Link to="/">Home</Link><span aria-hidden="true">/</span><Link to="/#home-partners-title">Brands</Link><span aria-hidden="true">/</span><span aria-current="page">Durian</span>
                        </nav>
                        <img src={editorialImage('durian-mark')} className="du-logo" alt="" width="120" height="51" />
                        <h1 id="du-title">Durian <em>Laminates</em></h1>
                        <p className="du-tagline">Crafting perfection since 1981.</p>
                        <p className="du-intro">Discover woodgrains, stone textures and solid colours for your project.</p>
                        <div className="du-actions">
                            <Link to={durianShopPath} className="du-primary">Shop Durian laminates <ArrowRight size={17} /></Link>
                            <a href="#durian-catalogues" className="editorial-link du-text-action">Browse catalogues</a>
                        </div>
                    </div>
                    <div className="du-hero-media">
                        <img src={durianImage('walnut-room')} className="du-hero-image" width="962" height="722" alt="Sunlit walnut wall panelling behind a cane chair and red stone table" decoding="async" />
                        <Link to={walnutPath} className="du-hotspot">
                            <img src={durianImage('walnut-detail')} width="44" height="44" alt="" />
                            <span><strong>{walnut?.name || 'American Walnut Classic'}</strong><small>{walnut?.texture || 'Woodgrain'} · {walnutFinish[0].toUpperCase() + walnutFinish.slice(1)} · {thickness}</small></span>
                            <ArrowRight className="du-hotspot-arrow" size={18} />
                        </Link>
                    </div>
                </section>

                <section className="du-stats-band" aria-label="Durian at a glance">
                    <dl className="du-stats store-wrap">{stats.map(([value, label]) => (
                        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                    ))}</dl>
                </section>
            </div>

            <section className="du-collections du-section store-wrap" aria-labelledby="du-collections-title">
                <h2 id="du-collections-title">Explore by <em>collection</em></h2>
                <div className="du-collection-grid">
                    {durianCollections.map(collection => (
                        <Link className="du-collection" to={`${durianShopPath}&durianCollection=${collection.id}`} key={collection.id}>
                            <div><img src={durianImage(collection.id)} alt="" width="225" height="158" loading="lazy" decoding="async" /></div>
                            <h3>{collection.title} <ArrowRight size={18} /></h3>
                        </Link>
                    ))}
                </div>
            </section>

            <section className="du-featured-band" aria-labelledby="du-featured-title">
                <div className="du-section store-wrap">
                    <div className="du-featured-head">
                        <h2 id="du-featured-title">Featured from <em>Durian</em></h2>
                        <Link to={durianShopPath} className="editorial-link du-text-action">View all Durian products <ArrowRight size={19} /></Link>
                    </div>
                    <div className="du-featured-grid">
                        {featured.map(product => <ProductCard product={product} key={product.id} />)}
                    </div>
                </div>
            </section>

            <DurianCatalogueLibrary />

            <section className="du-quote" aria-labelledby="du-quote-title">
                <div className="du-quote-copy">
                    <h2 id="du-quote-title">Get a <em>Durian</em> quote.</h2>
                    <p>Send your finish codes and sheet quantities for project pricing.</p>
                    <p className="du-quote-note">Our team aims to respond within 24 hours.</p>
                    <Link to={durianQuotePath} className="du-primary">Request a Durian quote <ArrowRight size={20} /></Link>
                </div>
                <img src={durianImage('quote-studio')} alt="Walnut and stone laminate samples laid over an architectural drawing" width="814" height="498" loading="lazy" decoding="async" />
            </section>
        </div>
    );
}
