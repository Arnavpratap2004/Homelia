import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { productsApi } from '../api';
import { sendInquiry } from '../api/inquiries';
import { ProductImage } from '../components/ProductCard';
import { gattani } from '../data/gattani';
import { sampleRequestPath, storefrontProduct, storefrontProducts } from '../data/storefront';
import {
    Package,
    ChevronRight,
    Plus,
    Minus,
    Trash2,
    CheckCircle2,
    Truck
} from 'lucide-react';
import type { Product } from '../data/products';
import './SampleOrder.css';

interface SampleItem {
    productId: string;
    quantity: number;
}

const SampleOrder = ({ requestedId }: { requestedId: string }) => {
    const [listedProducts, setListedProducts] = useState<Product[]>([]);
    const [loading, setLoading] = useState(true);
    const [requestedProduct, setRequestedProduct] = useState<Product>();
    const [selectedSamples, setSelectedSamples] = useState<SampleItem[]>([]);
    const [submitted, setSubmitted] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');
    const maxSamplesPerProduct = 2;
    const maxTotalSamples = 10;
    const sampleProducts = requestedProduct
        ? [requestedProduct, ...listedProducts.filter(product => product.id !== requestedProduct.id).slice(0, 7)]
        : listedProducts;

    useEffect(() => {
        let cancelled = false;
        productsApi.list({ brand: gattani.apiBrand, limit: 8 })
            .then(response => { if (!cancelled && response.success) setListedProducts(storefrontProducts(response.data)); })
            .catch(() => { /* Offer a sample enquiry when the inventory cannot be loaded. */ })
            .finally(() => { if (!cancelled) setLoading(false); });
        return () => { cancelled = true; };
    }, []);

    useEffect(() => {
        if (!requestedId) return;
        let cancelled = false;
        productsApi.getById(requestedId).then(response => {
            const product = storefrontProduct(response.data);
            if (!cancelled && response.success && product) {
                setRequestedProduct(product);
                setSelectedSamples(items => !items.some(item => item.productId === product.id)
                    && items.reduce((total, item) => total + item.quantity, 0) < maxTotalSamples
                    ? [{ productId: product.id, quantity: 1 }, ...items] : items);
            }
        }).catch(() => { /* The sample enquiry is still available. */ });
        return () => { cancelled = true; };
    }, [requestedId]);

    const getSampleCount = (productId: string) => {
        return selectedSamples.find(s => s.productId === productId)?.quantity || 0;
    };

    const getTotalSamples = () => {
        return selectedSamples.reduce((sum, s) => sum + s.quantity, 0);
    };

    const addSample = (productId: string) => {
        if (getTotalSamples() >= maxTotalSamples) return;

        setSelectedSamples(prev => {
            const existing = prev.find(s => s.productId === productId);
            if (existing) {
                if (existing.quantity >= maxSamplesPerProduct) return prev;
                return prev.map(s =>
                    s.productId === productId
                        ? { ...s, quantity: s.quantity + 1 }
                        : s
                );
            }
            return [...prev, { productId, quantity: 1 }];
        });
    };

    const removeSample = (productId: string) => {
        setSelectedSamples(prev => {
            const existing = prev.find(s => s.productId === productId);
            if (existing && existing.quantity > 1) {
                return prev.map(s =>
                    s.productId === productId
                        ? { ...s, quantity: s.quantity - 1 }
                        : s
                );
            }
            return prev.filter(s => s.productId !== productId);
        });
    };

    const clearSamples = () => setSelectedSamples([]);

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (sending || !selectedSamples.length) return;
        const details = new FormData(e.currentTarget);
        const email = String(details.get('email') || '');
        const finishes = selectedSamples.map(item => {
            const product = sampleProducts.find(p => p.id === item.productId);
            return `${item.quantity} × ${product?.name} (${product?.sku})`;
        }).join('\n');
        setSending(true);
        setError('');
        try {
            await sendInquiry({
                subject: 'Homelia sample request',
                name: String(details.get('name') || ''),
                phone: String(details.get('phone') || ''),
                email,
                replyto: email,
                message: `Requested samples:\n${finishes}\n\nDelivery address:\n${details.get('address')}`,
            });
            setSubmitted(true);
        } catch {
            setError('We could not send your sample request. Please try again or contact us.');
        } finally {
            setSending(false);
        }
    };

    if (submitted) {
        return (
            <div className="sample-success-page">
                <div className="container">
                    <div className="success-card card">
                        <div className="success-icon">
                            <CheckCircle2 size={64} />
                        </div>
                        <h1>Sample request sent</h1>
                        <p>Our team will be in touch to confirm availability, delivery, and shipping charges.</p>
                        <div className="success-details">
                            <div className="detail-item">
                                <span>Samples requested:</span>
                                <strong>{getTotalSamples()} samples</strong>
                            </div>
                        </div>
                        <div className="success-actions">
                            <Link to="/" className="btn btn-primary">Return to Home</Link>
                            <Link to="/catalog" className="btn btn-outline">Continue Browsing</Link>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="sample-order-page">
            {/* Header */}
            <div className="sample-header">
                <div className="container">
                    <div className="breadcrumb">
                        <Link to="/">Home</Link>
                        <ChevronRight size={14} />
                        <span>Order Samples</span>
                    </div>
                    <h1>Order Laminate Samples</h1>
                    <p>Experience our laminates firsthand. Order up to {maxTotalSamples} samples to evaluate before your purchase.</p>
                </div>
            </div>

            <div className="container">
                <div className="sample-layout">
                    {/* Products Grid */}
                    <div className="sample-products">
                        <div className="sample-products-header">
                            <h2>Select Samples</h2>
                            <span className="sample-counter">
                                {getTotalSamples()} / {maxTotalSamples} samples selected
                            </span>
                        </div>
                        {!sampleProducts.length && (loading ? <p role="status">Loading Gattani samples…</p> : <div>
                            <p>Ask us which Gattani laminate samples are available for your project.</p>
                            <Link to={sampleRequestPath} className="btn btn-primary">Request Gattani samples</Link>
                        </div>)}
                        <div className="sample-grid">
                            {sampleProducts.map(product => {
                                const count = getSampleCount(product.id);
                                return (
                                    <div key={product.id} className={`sample-product-card card ${count > 0 ? 'selected' : ''}`}>
                                        <div
                                            className="sample-swatch"
                                            style={{ background: product.colors[0] }}
                                        >
                                            <ProductImage product={product} className="sample-finish-photo" />
                                            <div className="brand-tag">
                                                {gattani.name}
                                            </div>
                                        </div>
                                        <div className="sample-info">
                                            <span className="sample-texture">{product.texture}</span>
                                            <h3>{product.name}</h3>
                                            <p>{product.finish} • {product.thickness}</p>
                                            <div className="sample-controls">
                                                {count > 0 ? (
                                                    <div className="quantity-control">
                                                        <button onClick={() => removeSample(product.id)}>
                                                            <Minus size={16} />
                                                        </button>
                                                        <span>{count}</span>
                                                        <button
                                                            onClick={() => addSample(product.id)}
                                                            disabled={count >= maxSamplesPerProduct || getTotalSamples() >= maxTotalSamples}
                                                        >
                                                            <Plus size={16} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <button
                                                        className="btn btn-outline btn-sm"
                                                        onClick={() => addSample(product.id)}
                                                        disabled={getTotalSamples() >= maxTotalSamples}
                                                    >
                                                        <Plus size={14} />
                                                        Add Sample
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Sidebar / Cart */}
                    <aside className="sample-sidebar">
                        <div className="sample-cart card">
                            <div className="cart-header">
                                <h3><Package size={18} /> Sample Cart</h3>
                                {selectedSamples.length > 0 && (
                                    <button className="clear-btn" onClick={clearSamples}>
                                        <Trash2 size={14} />
                                        Clear
                                    </button>
                                )}
                            </div>

                            {error && <p role="alert" className="sample-submit-error">{error}</p>}
                            {selectedSamples.length > 0 ? (
                                <>
                                    <div className="cart-items">
                                        {selectedSamples.map(item => {
                                            const product = sampleProducts.find(p => p.id === item.productId);
                                            if (!product) return null;
                                            return (
                                                <div key={item.productId} className="cart-item">
                                                    <div
                                                        className="item-swatch"
                                                        style={{ background: product.colors[0] }}
                                                    />
                                                    <div className="item-info">
                                                        <span className="item-name">{product.name}</span>
                                                        <span className="item-qty">Qty: {item.quantity}</span>
                                                    </div>
                                                    <button
                                                        className="remove-btn"
                                                        onClick={() => removeSample(item.productId)}
                                                    >
                                                        <Minus size={14} />
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="cart-summary">
                                        <div className="summary-row">
                                            <span>Total Samples</span>
                                            <strong>{getTotalSamples()}</strong>
                                        </div>
                                        <div className="summary-row">
                                            <span>Sample Cost</span>
                                            <strong>FREE</strong>
                                        </div>
                                        <div className="summary-row">
                                            <span>Shipping</span>
                                            <strong>₹99</strong>
                                        </div>
                                        <div className="summary-row total">
                                            <span>Total</span>
                                            <strong>₹99</strong>
                                        </div>
                                    </div>

                                    <form onSubmit={handleSubmit} className="checkout-form">
                                        <div className="input-group">
                                            <label className="input-label" htmlFor="sample-name">Full Name *</label>
                                            <input id="sample-name" name="name" type="text" className="input" required placeholder="Your name" />
                                        </div>
                                        <div className="input-group">
                                            <label className="input-label" htmlFor="sample-phone">Phone *</label>
                                            <input id="sample-phone" name="phone" type="tel" className="input" required placeholder="+91 98765 43210" />
                                        </div>
                                        <div className="input-group">
                                            <label className="input-label" htmlFor="sample-email">Email *</label>
                                            <input id="sample-email" name="email" type="email" className="input" required placeholder="your@email.com" />
                                        </div>
                                        <div className="input-group">
                                            <label className="input-label" htmlFor="sample-address">Shipping Address *</label>
                                            <textarea id="sample-address" name="address" className="input textarea" required placeholder="Complete address with PIN code" rows={3} />
                                        </div>
                                        <button type="submit" className="btn btn-primary btn-lg order-btn" disabled={sending}>
                                            <Truck size={18} />
                                            {sending ? 'Sending…' : 'Send sample request'}
                                        </button>
                                    </form>
                                </>
                            ) : (
                                <div className="cart-empty">
                                    <Package size={40} />
                                    <p>Select samples from the catalog to order</p>
                                </div>
                            )}
                        </div>

                        <div className="sample-info-card card">
                            <h4>Sample Policy</h4>
                            <ul>
                                <li>Max {maxSamplesPerProduct} samples per product</li>
                                <li>Max {maxTotalSamples} samples per order</li>
                                <li>Samples are credited on bulk orders</li>
                                <li>Delivery in 2-3 business days</li>
                            </ul>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
};

export default function SampleOrderPage() {
    const [params] = useSearchParams();
    const requestedId = params.get('product') || '';
    return <SampleOrder key={requestedId} requestedId={requestedId} />;
}
