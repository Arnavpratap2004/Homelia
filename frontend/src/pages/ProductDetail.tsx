import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowRight, Check, Heart, Minus, Plus, ShoppingBag } from 'lucide-react';
import { productsApi } from '../api';
import { ProductImage } from '../components/ProductCard';
import { useCart } from '../context/CartContext';
import { useSaved } from '../context/SavedContext';
import { formatPrice, getProductById, type Product } from '../data/products';
import { canOrder, cartEntry, quoteFor, sheetCount, storefrontProduct } from '../data/storefront';
import './ProductDetail.css';

function ProductView({ product }: { product: Product }) {
    const [requestedQuantity, setQuantity] = useState<number>();
    const { addToCart } = useCart();
    const { saved, toggleSaved } = useSaved();
    const [added, setAdded] = useState(false);
    const quantity = Math.max(product.moq, requestedQuantity ?? product.moq);
    const isSaved = saved.some(item => item.id === product.id);
    const brand = product.brand === 'durian' ? 'Durian Laminates' : 'Rockstar Laminates';
    const specs = Object.entries({
        Finish: product.finish,
        Thickness: product.thickness,
        'Sheet size': product.sheetSize ? `${product.sheetSize} ft` : '',
        ...product.technicalSpecs,
    }).filter(([, value]) => Boolean(value));

    return (
        <div className="store-product store-wrap">
            <nav className="store-product-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><Link to="/catalog">Laminates</Link><span aria-hidden="true">/</span><span>{product.name}</span></nav>
            <section className="store-product-grid" aria-labelledby="store-product-name">
                <div className="store-product-photo" style={{ background: product.colors[0] }}><ProductImage product={product} />{product.bestseller && <span className="pc-badge">Bestseller</span>}</div>
                <div className="store-product-copy">
                    <div className="store-product-brand"><Link to={`/brands/${product.brand}`}>{brand}</Link><button className="store-product-save" type="button" aria-pressed={isSaved} aria-label={`Save ${product.name}`} onClick={() => toggleSaved(product)}><Heart size={21} fill={isSaved ? 'currentColor' : 'none'} /></button></div>
                    <h1 id="store-product-name">{product.name}</h1>
                    <p className="store-product-meta">{[product.texture, product.sku].filter(Boolean).join(' · ')}</p>
                    {product.description && <p className="store-product-description">{product.description}</p>}
                    <p className="store-product-price">{formatPrice(product.price)}{product.price !== null && <small> / sheet, excl. GST</small>}</p>
                    {canOrder(product) ? (
                        <>
                            <div className="store-product-quantity">
                                <div><button type="button" aria-label="Decrease quantity" disabled={quantity <= product.moq} onClick={() => setQuantity(quantity - 1)}><Minus size={17} /></button><output aria-label="Sheet quantity">{quantity}</output><button type="button" aria-label="Increase quantity" onClick={() => setQuantity(quantity + 1)}><Plus size={17} /></button></div>
                            </div>
                            <div className="store-product-actions">
                                <button type="button" className="btn btn-primary" onClick={() => { addToCart(cartEntry(product, quantity)); setAdded(true); }}><ShoppingBag size={17} /> Add to cart</button>
                                {added && <Link to="/cart" className="editorial-link"><Check size={17} /> View cart</Link>}
                            </div>
                            <span className="sr-only" role="status">{added ? `${product.name} added to cart.` : ''}</span>
                        </>
                    ) : <p className="store-product-availability">{product.inStock ? 'Ask our team for pricing for your project.' : 'Contact us to check availability.'}</p>}
                    <div className="store-product-actions">
                        <Link to={quoteFor(product)} className="editorial-link">Request a quote <ArrowRight size={18} /></Link>
                        <Link to={`/sample-order?product=${encodeURIComponent(product.id)}`} className="editorial-link">Request a sample <ArrowRight size={18} /></Link>
                    </div>
                    <ul className="store-product-tiers" aria-label="Ways to buy">
                        <li><strong>Retail orders</strong><span>Available from {sheetCount(product.moq)}</span></li>
                        <li><strong>Wholesale orders</strong><Link to="/bulk-order">Special bulk pricing</Link></li>
                        <li><strong>Contractors &amp; dealers</strong><Link to={quoteFor(product)}>Request a quotation</Link></li>
                    </ul>
                </div>
            </section>
            <section className="store-product-details" aria-labelledby="store-product-details-title">
                <div><h2 id="store-product-details-title">Finish &amp; specifications</h2><dl>{specs.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></div>
                <div><h2>For your space</h2>{product.applications.length > 0 && <p>{product.applications.map(application => application.replace(/-/g, ' ')).join(' · ')}</p>}
                    <p>See more designs and finishes in the brand catalogues.</p><Link to={`/brands/${product.brand}`} className="editorial-link">Explore {brand} <ArrowRight size={18} /></Link></div>
            </section>
        </div>
    );
}

function ProductLoader({ id }: { id: string }) {
    const [product, setProduct] = useState(() => getProductById(id));
    const { saved } = useSaved();
    const [loading, setLoading] = useState(true);
    const display = product || saved.find(item => item.id === id);

    useEffect(() => {
        let cancelled = false;
        productsApi.getById(id).then(response => {
            const live = storefrontProduct(response.data);
            if (!cancelled && response.success && live) setProduct(live);
        }).catch(() => { /* Seed items remain viewable without the API. */ })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, [id]);

    if (display) return <ProductView product={display} />;
    return <div className="store-product-empty store-wrap"><h1>{loading ? 'Loading laminate…' : 'Laminate not found'}</h1><Link to="/catalog" className="editorial-link">Browse laminates <ArrowRight size={18} /></Link></div>;
}

export default function ProductDetail() {
    const { id = '' } = useParams<{ id: string }>();
    return <ProductLoader key={id} id={id} />;
}
