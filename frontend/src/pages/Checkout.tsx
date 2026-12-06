import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
    ChevronLeft,
    Truck,
    Shield,
    Check,
    CheckCircle2,
    FileText,
    AlertCircle,
    Loader2,
    Lock,
    Sparkles
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { ordersApi } from '../api';
import { formatPrice } from '../data/products';
import './Checkout.css';

interface CheckoutStep {
    id: number;
    title: string;
    completed: boolean;
}

const Checkout = () => {
    // Navigation available if needed in future
    const { items, subtotal, clearCart } = useCart();
    const [currentStep, setCurrentStep] = useState(1);
    const [orderPlaced, setOrderPlaced] = useState(false);
    const [orderId, setOrderId] = useState('');
    const [confirmedTotal, setConfirmedTotal] = useState<number | null>(null);
    const { isAuthenticated, isLoading: authLoading } = useAuth();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [orderNotes, setOrderNotes] = useState('');
    const mainRef = useRef<HTMLDivElement>(null);
    // Bring the new step into view when moving between steps from lower on the page
    useEffect(() => {
        const main = mainRef.current;
        if (!main) return;
        const top = main.getBoundingClientRect().top + window.scrollY - 96;
        if (window.scrollY > top) window.scrollTo({ top, behavior: 'smooth' });
    }, [currentStep]);

    // Form state
    const [shippingAddress, setShippingAddress] = useState({
        name: '',
        phone: '',
        address1: '',
        address2: '',
        city: '',
        state: '',
        pincode: ''
    });

    // Product lookup available if needed: products.find(p => p.id === id)

    const gstRate = 0.18;
    const gstAmount = subtotal * gstRate;
    const shipping = Math.max(500, items.reduce((sum, item) => sum + item.quantity * 50, 0));
    const total = subtotal + gstAmount + shipping;

    const steps: CheckoutStep[] = [
        { id: 1, title: 'Delivery', completed: currentStep > 1 },
        { id: 2, title: 'Billing', completed: currentStep > 2 },
        { id: 3, title: 'Review', completed: currentStep > 3 },
    ];

    const handlePlaceOrder = async () => {
        setIsLoading(true);
        setError(null);

        try {
            const response = await ordersApi.create({
                items: items.map(item => ({
                    productId: item.productId,
                    quantity: item.quantity
                })),
                shippingAddress: shippingAddress,
                billingAddress: shippingAddress,
                notes: orderNotes.trim() || undefined
            });

            if (response.success) {
                const order = response.data as { orderNumber?: string; totalAmount?: string | number } | undefined;
                setOrderId(order?.orderNumber ?? '');
                const amount = Number(order?.totalAmount);
                setConfirmedTotal(Number.isFinite(amount) ? amount : null);
                clearCart();
                setOrderPlaced(true);
                window.scrollTo(0, 0); // Scroll to top for success message
            } else {
                setError(response.message || 'Failed to place order');
            }
        } catch (err) {
            console.error('Order error:', err);
            setError(err instanceof Error ? err.message : 'Failed to place order. Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    // Redirect if cart is empty and not showing success
    if (items.length === 0 && !orderPlaced) {
        return (
            <div className="cart-empty-page">
                <div className="container">
                    <div className="empty-cart-card card">
                        <div className="empty-icon-bg">
                            <Sparkles size={48} />
                        </div>
                        <h1>Your Cart is Waiting</h1>
                        <p>Fill it with things that make your house a home.</p>
                        <Link to="/catalog" className="btn btn-primary btn-lg">
                            Explore Collection
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    if (!isAuthenticated && !orderPlaced) {
        return <div className="cart-empty-page"><div className="container"><div className="empty-cart-card card">
            <Lock size={44} />
            <h1>{authLoading ? 'Checking your account…' : 'Sign in to check out'}</h1>
            {!authLoading && <><p>Your laminates will stay in your cart while you sign in.</p>
                <Link to="/login?next=checkout" className="btn btn-primary">Sign in</Link>
                <Link to="/request-quote" className="editorial-link">Request a quote instead</Link></>}
        </div></div></div>;
    }

    if (orderPlaced) {
        return (
            <div className="order-success-page">
                <div className="confetti-container">
                    {[...Array(20)].map((_, i) => (
                        <div key={i} className="confetti" style={{
                            left: `${Math.random() * 100}%`,
                            animationDelay: `${Math.random() * 2}s`,
                            backgroundColor: ['#661d23', '#99723d', '#dcb983', '#b59870'][Math.floor(Math.random() * 4)]
                        }}></div>
                    ))}
                </div>
                <div className="container">
                    <div className="success-content">
                        <div className="success-header">
                            <div className="success-icon-bloom">
                                <CheckCircle2 size={56} />
                            </div>
                            <h1>Order placed</h1>
                            <p className="success-subtitle">Your order is awaiting payment. No payment was collected here.</p>
                        </div>

                        <div className="order-receipt card">
                            <div className="receipt-header">
                                <span>Order reference</span>
                                <strong>{orderId}</strong>
                            </div>
                            <div className="receipt-body">
                                <div className="receipt-row">
                                    <span>Amount due</span>
                                    <strong>{confirmedTotal === null ? 'See your order' : formatPrice(confirmedTotal)}</strong>
                                </div>
                                <div className="receipt-divider"></div>
                                <p className="receipt-note">
                                    View your order for details, or contact Homelia for payment instructions.
                                </p>
                            </div>
                        </div>

                        <div className="success-actions">
                            <Link to="/dashboard" className="btn btn-primary">
                                Track Order
                            </Link>
                            <Link to="/" className="btn btn-ghost">
                                Return Home
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="checkout-page">
            <div className="container">
                <header className="checkout-head">
                    <nav className="checkout-crumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span aria-hidden="true">/</span><Link to="/cart">Cart</Link><span aria-hidden="true">/</span><span aria-current="page">Checkout</span></nav>
                    <div className="checkout-title">
                        <h1>Checkout</h1>
                        <div className="secure-badge">
                            <Lock size={14} />
                            <span>Secure checkout</span>
                        </div>
                    </div>
                </header>
                <div className="checkout-layout">
                    <div className="checkout-main" ref={mainRef}>
                        <div className="checkout-progress">
                            {steps.map((step, idx) => (
                                <div key={step.id} className={`progress-step ${currentStep === step.id ? 'active' : ''} ${step.completed ? 'completed' : ''}`}>
                                    <div className="step-marker">
                                        {step.completed ? <Check size={15} strokeWidth={2.5} /> : <span>{step.id}</span>}
                                    </div>
                                    <span className="step-label">{step.title}</span>
                                    {idx < steps.length - 1 && <div className="step-connector"></div>}
                                </div>
                            ))}
                        </div>

                        {/* Step 1: Shipping */}
                        {currentStep === 1 && (
                            <div className="form-section fade-in">
                                <div className="section-header">
                                    <h2>Where should we send your order?</h2>
                                    <p>We'll ensure it arrives safely to your doorstep.</p>
                                </div>
                                <form className="checkout-form">
                                    <div className="form-grid">
                                        <div className="input-group">
                                            <label htmlFor="checkout-name">Full name</label>
                                            <input
                                                id="checkout-name"
                                                type="text"
                                                autoComplete="name"
                                                placeholder="e.g. Arnav Sharma"
                                                maxLength={100}
                                                autoFocus
                                                value={shippingAddress.name}
                                                onChange={(e) => setShippingAddress({ ...shippingAddress, name: e.target.value })}
                                            />
                                        </div>
                                        <div className="input-group">
                                            <label htmlFor="checkout-phone">Mobile number</label>
                                            <input
                                                id="checkout-phone"
                                                type="tel"
                                                autoComplete="tel"
                                                inputMode="tel"
                                                placeholder="+91 98765 43210"
                                                maxLength={20}
                                                value={shippingAddress.phone}
                                                onChange={(e) => setShippingAddress({ ...shippingAddress, phone: e.target.value })}
                                            />
                                        </div>
                                        <div className="input-group full-width">
                                            <label htmlFor="checkout-address1">Address</label>
                                            <input
                                                id="checkout-address1"
                                                type="text"
                                                autoComplete="address-line1"
                                                placeholder="Street address, apartment, suite"
                                                maxLength={200}
                                                value={shippingAddress.address1}
                                                onChange={(e) => setShippingAddress({ ...shippingAddress, address1: e.target.value })}
                                            />
                                        </div>
                                        <div className="input-group full-width">
                                            <label htmlFor="checkout-address2">Landmark (optional)</label>
                                            <input
                                                id="checkout-address2"
                                                type="text"
                                                autoComplete="address-line2"
                                                maxLength={200}
                                                value={shippingAddress.address2}
                                                onChange={(e) => setShippingAddress({ ...shippingAddress, address2: e.target.value })}
                                            />
                                        </div>
                                        <div className="input-group">
                                            <label htmlFor="checkout-city">City</label>
                                            <input
                                                id="checkout-city"
                                                type="text"
                                                autoComplete="address-level2"
                                                maxLength={100}
                                                value={shippingAddress.city}
                                                onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                                            />
                                        </div>
                                        <div className="input-group">
                                            <label htmlFor="checkout-state">State</label>
                                            <input
                                                id="checkout-state"
                                                type="text"
                                                autoComplete="address-level1"
                                                placeholder="e.g. Bihar"
                                                maxLength={100}
                                                value={shippingAddress.state}
                                                onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                                            />
                                        </div>
                                        <div className="input-group">
                                            <label htmlFor="checkout-pincode">PIN code</label>
                                            <input
                                                id="checkout-pincode"
                                                type="text"
                                                autoComplete="postal-code"
                                                inputMode="numeric"
                                                pattern="[0-9]{6}"
                                                maxLength={6}
                                                value={shippingAddress.pincode}
                                                onChange={(e) => setShippingAddress({ ...shippingAddress, pincode: e.target.value })}
                                            />
                                        </div>
                                    </div>

                                    <div className="form-actions">
                                        <Link to="/cart" className="btn-back">
                                            <ChevronLeft size={16} />
                                            Back to Cart
                                        </Link>
                                        <button
                                            type="button"
                                            className="btn btn-primary"
                                            onClick={() => setCurrentStep(2)}
                                            disabled={!shippingAddress.name.trim() || !shippingAddress.phone.trim() || !shippingAddress.address1.trim() || !shippingAddress.city.trim() || !shippingAddress.state.trim() || !/^\d{6}$/.test(shippingAddress.pincode.trim())}
                                        >
                                            Continue to Details
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}

                        {/* Step 2: Billing */}
                        {currentStep === 2 && (
                            <div className="form-section fade-in">
                                <div className="section-header">
                                    <h2>Billing & Invoicing</h2>
                                    <p>Details for your tax invoice and warranty.</p>
                                </div>
                                <form className="checkout-form">
                                    <div className="gst-container">
                                        <div className="gst-header"><FileText size={18} /><h3>Billing details</h3></div>
                                        <p className="gst-hint">We'll use your delivery address and the GST details on your account for invoicing.</p>
                                    </div>
                                    <div className="input-group full-width">
                                        <label htmlFor="checkout-notes">Order notes</label>
                                        <textarea id="checkout-notes" placeholder="Any specific requirements or gate instructions?" rows={3} value={orderNotes} onChange={event => setOrderNotes(event.target.value)} />
                                    </div>

                                    <div className="form-actions">
                                        <button type="button" className="btn-back" onClick={() => setCurrentStep(1)}>
                                            <ChevronLeft size={16} />
                                            Back
                                        </button>
                                        <button type="button" className="btn btn-primary" onClick={() => setCurrentStep(3)}>
                                            Review order
                                        </button>
                                    </div>
                                </form>
                            </div>
                        )}

                        {/* Step 3: Payment */}
                        {currentStep === 3 && (
                            <div className="form-section fade-in">
                                <div className="section-header">
                                    <h2>Complete Your Order</h2>
                                    <p>Pay after placing your order. No payment is collected on this page.</p>
                                </div>
                                <div className="trust-badges"><div className="secure-note"><Shield size={16} /><span>Final pricing and freight are confirmed by the order service.</span></div></div>

                                {error && (
                                    <div className="error-banner">
                                        <AlertCircle size={18} />
                                        <span>{error}</span>
                                    </div>
                                )}

                                <div className="form-actions">
                                    <button type="button" className="btn-back" onClick={() => setCurrentStep(2)}>
                                        <ChevronLeft size={16} />
                                        Back
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn-primary btn-pay"
                                        onClick={handlePlaceOrder}
                                        disabled={isLoading}
                                    >
                                        {isLoading ? (
                                            <>
                                                <Loader2 size={18} className="animate-spin" />
                                                Processing...
                                            </>
                                        ) : (
                                            <>
                                                Place order
                                            </>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    <aside className="checkout-sidebar">
                        <div className="order-summary-card">
                            <h3>Order Summary</h3>
                            <div className="summary-list">
                                {items.map(item => {
                                    return (
                                        <div key={item.productId} className="summary-item">
                                            <div className="item-thumb" style={{ background: item.color || '#eee' }}></div>
                                            <div className="item-text">
                                                <h4>{item.name}</h4>
                                                <span>Qty: {item.quantity}</span>
                                            </div>
                                            <div className="item-cost">
                                                {formatPrice(item.price * item.quantity)}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="summary-breakdown">
                                <div className="breakdown-row">
                                    <span>Subtotal</span>
                                    <span>{formatPrice(subtotal)}</span>
                                </div>
                                <div className="breakdown-row">
                                    <span>GST (18%)</span>
                                    <span>{formatPrice(gstAmount)}</span>
                                </div>
                                <div className="breakdown-row">
                                    <span>Shipping</span>
                                    <span>{formatPrice(shipping)}</span>
                                </div>
                                <div className="breakdown-divider"></div>
                                <div className="breakdown-row total">
                                    <span>Estimated total</span>
                                    <span>{formatPrice(total)}</span>
                                </div>
                            </div>

                            <div className="trust-footer">
                                <div className="trust-pill">
                                    <Truck size={14} />
                                    <span>Pan-India delivery</span>
                                </div>
                            </div>
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
};

export default Checkout;
