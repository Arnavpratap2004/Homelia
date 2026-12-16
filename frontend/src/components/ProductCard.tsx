import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Heart, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useSaved } from '../context/SavedContext';
import { formatPrice, type Product } from '../data/products';
import { canOrder, cartEntry, quoteFor, sheetCount } from '../data/storefront';
import './ProductCard.css';

export function ProductImage({ product, className, src = product.images[0], eager = false }: {
    product: Product; className?: string; src?: string; eager?: boolean;
}) {
    const [failedSrc, setFailedSrc] = useState<string>();
    if (!src || src === failedSrc || src.startsWith('/images/products/')) return null;
    return <img className={className} src={src} alt={`${product.name} laminate finish`} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailedSrc(src)} />;
}

const ProductCard = ({ product, viewMode = 'grid', presentation, imageSrc, eagerImage }: {
    product: Product; viewMode?: 'grid' | 'list'; presentation?: 'brand-feature' | 'catalog'; imageSrc?: string; eagerImage?: boolean;
}) => {
    const { addToCart, isInCart } = useCart();
    const { saved, toggleSaved } = useSaved();
    const isSaved = saved.some(item => item.id === product.id);
    const inCart = isInCart(product.id);
    const [announcement, setAnnouncement] = useState('');
    const productPath = `/product/${product.id}`;
    const catalog = presentation === 'catalog';
    const finish = product.finish.charAt(0).toUpperCase() + product.finish.slice(1);
    const brandFeature = presentation === 'brand-feature';
    const finishDetails = [product.texture, finish].filter(Boolean).join(' · ');
    const brandDetails = `${product.brand === 'durian' ? 'Durian' : 'Rockstar'} · ${finishDetails}`;
    const bagIcon = catalog || brandFeature;

    return (
        <article className={`product-card ${viewMode}${catalog ? ' product-card--catalog' : ''}`}>
            <div className="pc-media">
                <Link to={productPath} className="pc-image-link" aria-label={`View ${product.name}`} style={{ background: product.colors[0] }}>
                    <ProductImage product={product} src={imageSrc} eager={eagerImage} />
                    {product.bestseller && <span className="pc-badge">Bestseller</span>}
                </Link>
                <button className="pc-save" type="button" aria-pressed={isSaved} aria-label={`Save ${product.name}`}
                    onClick={() => toggleSaved(product)}>
                    <Heart size={18} strokeWidth={1.5} fill={isSaved ? 'currentColor' : 'none'} />
                </button>
            </div>
            <div className="pc-info">
                {!brandFeature && !catalog && <p className="pc-meta">{brandDetails}</p>}
                <h3><Link to={productPath}>{product.name}</Link></h3>
                {(brandFeature || catalog) && <p className="pc-meta">{brandFeature ? finishDetails : brandDetails}</p>}
                <p className="pc-sku">{product.sku}</p>
                {viewMode === 'list' && product.description && <p className="pc-description">{product.description}</p>}
                <div className="pc-purchase">
                    <span className="pc-price">{catalog && product.price === null ? 'Price on request' : formatPrice(product.price)}{product.price !== null && <span> / sheet</span>}</span>
                    <span className="pc-moq">From {sheetCount(product.moq)}</span>
                    {inCart ? (
                        <Link to="/cart" className="editorial-link pc-order"><Check size={16} /> View cart</Link>
                    ) : canOrder(product) ? (
                        <button className="editorial-link pc-order quick-add-btn" type="button" onClick={() => {
                            addToCart(cartEntry(product));
                            setAnnouncement(`${sheetCount(product.moq)} of ${product.name} added to cart.`);
                        }}>{bagIcon && <ShoppingBag size={19} aria-hidden="true" />} Add to cart {!bagIcon && <ArrowRight size={17} aria-hidden="true" />}</button>
                    ) : (
                        <Link to={quoteFor(product)} className="editorial-link pc-order">Get a quote <ArrowRight size={17} /></Link>
                    )}
                </div>
                <p className="sr-only" role="status">{announcement}</p>
            </div>
        </article>
    );
};

export default ProductCard;
