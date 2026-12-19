import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
    ArrowRight,
    Boxes,
    CalendarDays,
    Clock,
    Coins,
    FileText,
    Gift,
    House,
    Package,
    Plus,
    Settings,
    ShoppingCart,
    TrendingUp,
    UserRound,
    UsersRound,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authApi, quotesApi, productsApi, ordersApi, creditApi } from '../../api';
import { formatAddress } from '../../data/invoice';
import { gattani } from '../../data/gattani';
import { formatPrice } from '../../data/products';
import { storefrontProducts } from '../../data/storefront';
import { editorialImage } from '../../data/storefront';
import { ConvertQuoteDialog, Drawer, PortalShell, initialDeliveryAddress, type DeliveryAddress, Status, Toast, formatDate, toList, useToast, type PortalNavItem } from '../../components/portal/PortalShell';
import './DealerDashboard.css';

type Tab = 'overview' | 'products' | 'orders' | 'quotes' | 'inventory' | 'partner' | 'settings';

const NAV: PortalNavItem<Tab>[] = [
    { id: 'overview', label: 'Dashboard', icon: House },
    { id: 'products', label: 'Products & pricing', icon: Package },
    { id: 'orders', label: 'My orders', icon: ShoppingCart },
    { id: 'quotes', label: 'Quotations', icon: FileText },
    { id: 'inventory', label: 'Stock status', icon: Boxes },
    { id: 'partner', label: 'Partner program', icon: UsersRound },
    { id: 'settings', label: 'Account settings', icon: Settings },
];

const TIERS = [
    { name: 'Bronze', min: 0, discount: 2, range: 'Under ₹5 lakh' },
    { name: 'Silver', min: 500000, discount: 5, range: '₹5 lakh to under ₹15 lakh' },
    { name: 'Gold', min: 1500000, discount: 8, range: '₹15 lakh and above' },
];

const BENEFITS: { icon: LucideIcon; title: string; text: string }[] = [
    { icon: Zap, title: 'Priority processing', text: 'Faster order fulfilment' },
    { icon: Package, title: 'Stock priority', text: 'Priority access during high demand' },
    { icon: Coins, title: 'Better margins', text: 'Partner discounts on orders' },
    { icon: UserRound, title: 'Account manager', text: 'Direct account support' },
    { icon: Gift, title: 'Early access', text: 'Preview new collections' },
    { icon: CalendarDays, title: 'Partner events', text: 'Meet other dealers' },
];

const TIMELINES = [
    { value: 'immediate', label: 'Immediate' },
    { value: '2-weeks', label: 'Within 2 weeks' },
    { value: '1-month', label: 'Within 1 month' },
    { value: 'planning', label: 'Planning phase' },
];

const INACTIVE_QUOTES = ['REJECTED', 'EXPIRED', 'CONVERTED'];

const tierFor = (limit: number) => [...TIERS].reverse().find(t => limit >= t.min) ?? TIERS[0];
const nextTierAfter = (name: string) => TIERS[TIERS.findIndex(t => t.name === name) + 1] ?? null;

function formatLakh(amount: number) {
    if (amount < 100000) return formatPrice(amount);
    const lakh = amount / 100000;
    return `₹${Number.isInteger(lakh) ? lakh : lakh.toFixed(1)} lakh`;
}

/* Line drawings used in the empty states */
function QuoteArt() {
    const sheet = (offset: number) => (
        <g key={offset}>
            <path d={`M20 ${109 + offset}v5l44 20 44-20v-5`} fill="var(--pt-paper)" />
            <path d={`M20 ${109 + offset}l44-20 44 20-44 20z`} fill="var(--pt-paper)" />
        </g>
    );
    return (
        <svg className="dlr-art" viewBox="0 0 190 170" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M80 10h62l26 26v112H80z" fill="var(--pt-paper)" />
            <path d="M142 10v26h26M96 46h32M96 64h56M96 82h56M96 100h40" />
            <path d="M138 116h20M138 124h20M144 116c11 0 11 16 0 16h-5l14 14" />
            {[28, 14, 0].map(sheet)}
        </svg>
    );
}

function SheetsArt() {
    return (
        <svg viewBox="0 0 120 100" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
            {[24, 12, 0].map(offset => (
                <g key={offset}>
                    <path d={`M14 ${38 + offset}v4l46 20 46-20v-4`} fill="var(--pt-tile)" />
                    <path d={`M14 ${38 + offset}l46-20 46 20-46 20z`} fill="var(--pt-tile)" />
                </g>
            ))}
        </svg>
    );
}

type Panel = { kind: 'quote-new' } | { kind: 'quote'; quote: any } | { kind: 'order'; order: any } | { kind: 'credit' } | null;

const emptyQuoteForm = { productId: '', quantity: '100', timeline: '', notes: '' };

const DealerDashboard = () => {
    const { user, logout, refreshUser } = useAuth();
    const [activeTab, setActiveTab] = useState<Tab>('overview');
    const [panel, setPanel] = useState<Panel>(null);
    const [confirmQuote, setConfirmQuote] = useState<any>(null);
    const [convertError, setConvertError] = useState<string | null>(null);
    const { toast, notify, dismiss } = useToast();

    const [orders, setOrders] = useState<any[]>([]);
    const [quotes, setQuotes] = useState<any[]>([]);
    const [products, setProducts] = useState<{ id: string; name: string; sku: string }[]>([]);
    const [creditRequests, setCreditRequests] = useState<any[]>([]);
    const [isLoadingOrders, setIsLoadingOrders] = useState(true);
    const [isLoadingQuotes, setIsLoadingQuotes] = useState(true);

    const [profile, setProfile] = useState({ name: '', phone: '', companyName: '', gstNumber: '' });
    const [isSavingProfile, setIsSavingProfile] = useState(false);
    const [quoteForm, setQuoteForm] = useState(emptyQuoteForm);
    const [isSubmittingQuote, setIsSubmittingQuote] = useState(false);
    const [creditAmount, setCreditAmount] = useState('');
    const [creditNotes, setCreditNotes] = useState('');
    const [isSubmittingCredit, setIsSubmittingCredit] = useState(false);
    const [isConverting, setIsConverting] = useState(false);

    const fetchOrders = async () => {
        setIsLoadingOrders(true);
        try {
            const response = await ordersApi.list({ limit: 10 });
            if (response.success) setOrders(toList(response.data));
        } catch (error) {
            console.error('Error fetching orders:', error);
        } finally {
            setIsLoadingOrders(false);
        }
    };

    const fetchQuotes = async () => {
        setIsLoadingQuotes(true);
        try {
            const response = await quotesApi.list({ limit: 10 });
            if (response.success) setQuotes(toList(response.data));
        } catch (error) {
            console.error('Error fetching quotes:', error);
        } finally {
            setIsLoadingQuotes(false);
        }
    };

    const fetchProducts = async () => {
        try {
            const response = await productsApi.list({ brand: gattani.apiBrand, limit: 50 });
            if (response.success) setProducts(storefrontProducts(response.data).map(({ id, name, sku }) => ({ id, name, sku })));
        } catch (error) {
            console.error('Error fetching products:', error);
        }
    };

    useEffect(() => {
        fetchOrders();
        fetchQuotes();
        fetchProducts();
    }, []);

    // Keep the settings form in step with the signed-in account
    useEffect(() => {
        if (user) setProfile({ name: user.name || '', phone: user.phone || '', companyName: user.companyName || '', gstNumber: user.gstNumber || '' });
    }, [user]);

    // Load credit history and the latest limit when the credit panel opens
    useEffect(() => {
        if (panel?.kind !== 'credit') return;
        refreshUser();
        creditApi.getMyRequests()
            .then(response => { if (response.success) setCreditRequests(toList(response.data)); })
            .catch(error => console.error('Error fetching credit requests:', error));
    }, [panel?.kind]);

    // Escape closes the top-most layer first
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            if (confirmQuote) { if (!isConverting) setConfirmQuote(null); }
            else if (panel) setPanel(null);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [confirmQuote, panel, isConverting]);

    const creditLimit = user?.creditLimit != null ? Number(user.creditLimit) || 0 : 0;
    const tier = tierFor(creditLimit);
    const nextTier = nextTierAfter(tier.name);
    const toNextTier = nextTier ? Math.max(0, nextTier.min - creditLimit) : 0;
    const tierProgress = nextTier ? Math.min(100, Math.max(0, ((creditLimit - tier.min) / (nextTier.min - tier.min)) * 100)) : 100;

    const totalPurchases = orders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
    const pendingOrders = orders.filter(o => o.status === 'PENDING' || o.status === 'PROCESSING').length;
    const activeQuotes = quotes.filter(q => !INACTIVE_QUOTES.includes(q.status));

    const goTo = (tab: Tab) => {
        setActiveTab(tab);
        window.scrollTo(0, 0);
    };

    const openQuoteForm = () => {
        setQuoteForm(emptyQuoteForm);
        setPanel({ kind: 'quote-new' });
    };

    const handleLogout = async () => {
        await logout();
        window.location.href = '/';
    };

    const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsSavingProfile(true);
        try {
            const response = await authApi.updateProfile(profile);
            if (response.success) {
                refreshUser();
                notify('Profile saved.');
            } else {
                notify(response.message || 'Could not save your profile. Please try again.', 'error');
            }
        } catch (error) {
            console.error('Error saving profile:', error);
            notify('Could not save your profile. Please try again.', 'error');
        } finally {
            setIsSavingProfile(false);
        }
    };

    const handleCreateQuote = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsSubmittingQuote(true);
        try {
            const product = products.find(p => p.id === quoteForm.productId);
            if (!product) throw new Error('Select an available Gattani product.');
            const timeline = TIMELINES.find(t => t.value === quoteForm.timeline)?.value || '';
            const response = await quotesApi.create({
                items: [{ productId: quoteForm.productId, requestedQty: Number(quoteForm.quantity) }],
                notes: `Brand: ${gattani.name}\nTimeline: ${timeline}\nNotes: ${quoteForm.notes}`,
            });
            if (response.success) {
                setPanel(null);
                notify('Quote request sent. We’ll reply with pricing soon.');
                fetchQuotes();
                goTo('quotes');
            } else {
                notify(response.message || 'Could not send your quote request. Please try again.', 'error');
            }
        } catch (error) {
            console.error('Error creating quote:', error);
            notify('Could not send your quote request. Please try again.', 'error');
        } finally {
            setIsSubmittingQuote(false);
        }
    };

    const openOrder = (order: any) => {
        setPanel({ kind: 'order', order });
        ordersApi.getById(order.id)
            .then(response => setPanel(current => current?.kind === 'order' && current.order.id === order.id ? { kind: 'order', order: { ...order, ...(response.data as object) } } : current))
            .catch(() => notify('Could not load the full order details. Please try again.', 'error'));
    };

    const executeConversion = async (address: DeliveryAddress) => {
        if (!confirmQuote) return;
        setIsConverting(true);
        setConvertError(null);
        try {
            // Bill to the same address unless the profile already holds a separate billing address
            await quotesApi.convertToOrder(confirmQuote.id, {
                shippingAddress: address,
                billingAddress: user?.billingAddress && typeof user.billingAddress === 'object' ? user.billingAddress : address,
            });
            setConfirmQuote(null);
            setPanel(null);
            notify('Quote converted to an order.');
            fetchQuotes();
            fetchOrders();
            goTo('orders');
        } catch (error) {
            setConvertError(error instanceof Error ? error.message : 'Could not convert this quote. Please try again.');
        } finally {
            setIsConverting(false);
        }
    };

    const handleRequestCredit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!creditAmount) return;
        setIsSubmittingCredit(true);
        try {
            const response = await creditApi.request(Number(creditAmount), creditNotes);
            if (response.success) {
                setPanel(null);
                setCreditAmount('');
                setCreditNotes('');
                notify('Credit request sent. Our team will review it.');
            } else {
                notify(response.message || 'Could not send your request. Please try again.', 'error');
            }
        } catch (error) {
            console.error('Error requesting credit:', error);
            notify('Could not send your request. Please check your connection.', 'error');
        } finally {
            setIsSubmittingCredit(false);
        }
    };

    const quoteNumber = (q: any) => q.quoteNumber || String(q.id).slice(-8);
    const orderNumber = (o: any) => o.orderNumber || String(o.id).slice(-8);
    const quoteSummary = (q: any) => `${q.items?.[0]?.product?.name || 'Custom request'}${q.items?.length > 1 ? ` +${q.items.length - 1} more` : ''}`;
    const quoteQty = (q: any) => (q.items || []).reduce((sum: number, item: any) => sum + Number(item.requestedQty || 0), 0);

    const listState = (loading: boolean, text: string) => <p className="pt-list-empty">{loading ? 'Loading…' : text}</p>;

    return (
        <>
            <PortalShell
                variant="dealer"
                label="Dealer portal"
                company={user?.companyName}
                userName={user?.name || 'Dealer'}
                nav={NAV.map(item => item.id === 'orders' ? { ...item, count: pendingOrders } : item)}
                active={activeTab}
                onNavigate={setActiveTab}
                onSignOut={handleLogout}
                onAvatarClick={() => goTo('settings')}
            >
                    {activeTab === 'overview' && (
                        <>
                            <div className="pt-page-head">
                                <div>
                                    <h1>Dealer dashboard</h1>
                                    <p>Welcome back, {user?.name || 'partner'}.</p>
                                </div>
                                <Link to="/catalog" className="pt-btn pt-btn--primary"><Plus aria-hidden="true" /> Place new order</Link>
                            </div>

                            <div className="dlr-hero">
                                <section className="dlr-tier-banner" aria-label="Partner tier">
                                    <div>
                                        <h2>{tier.name} partner</h2>
                                        <p>{tier.discount}% dealer discount</p>
                                    </div>
                                    <img src={editorialImage('material-study')} width="718" height="354" alt="" />
                                </section>
                                <section className="dlr-credit" aria-labelledby="pt-credit-title">
                                    <h2 id="pt-credit-title">Available credit</h2>
                                    <p className="dlr-credit-value">{formatPrice(creditLimit)}</p>
                                    <button type="button" className="dlr-credit-link" onClick={() => setPanel({ kind: 'credit' })}>Request increase <ArrowRight aria-hidden="true" /></button>
                                </section>
                            </div>

                            <section className="pt-card dlr-stats" aria-label="Order summary">
                                <div>
                                    <span className="dlr-stat-icon"><ShoppingCart aria-hidden="true" /></span>
                                    <span className="dlr-stat-copy"><span>Total orders</span><strong>{orders.length}</strong></span>
                                </div>
                                <div>
                                    <span className="dlr-stat-icon dlr-stat-icon--green"><TrendingUp aria-hidden="true" /></span>
                                    <span className="dlr-stat-copy"><span>Total purchases</span><strong>{formatPrice(totalPurchases)}</strong></span>
                                </div>
                                <div>
                                    <span className="dlr-stat-icon"><Clock aria-hidden="true" /></span>
                                    <span className="dlr-stat-copy"><span>Pending orders</span><strong>{pendingOrders}</strong></span>
                                </div>
                            </section>

                            <div className="dlr-two-col">
                                <section className="pt-card">
                                    <header className="pt-card-head">
                                        <h2>Recent orders</h2>
                                        <button type="button" className="pt-link" onClick={() => goTo('orders')}>View orders <ArrowRight aria-hidden="true" /></button>
                                    </header>
                                    {orders.length > 0 ? (
                                        <ul className="pt-list">
                                            {orders.slice(0, 3).map(order => (
                                                <li key={order.id}>
                                                    <button type="button" onClick={() => openOrder(order)}>
                                                        <span className="pt-list-main"><strong>{orderNumber(order)}</strong><span>{formatDate(order.createdAt)}</span></span>
                                                        <span className="pt-list-side"><span>{formatPrice(Number(order.totalAmount || 0))}</span><Status value={order.status} /></span>
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : listState(isLoadingOrders, 'No orders yet.')}
                                </section>
                                <section className="pt-card">
                                    <header className="pt-card-head">
                                        <h2>Active quotations</h2>
                                        <button type="button" className="pt-link" onClick={openQuoteForm}>Request a quote <ArrowRight aria-hidden="true" /></button>
                                    </header>
                                    {activeQuotes.length > 0 ? (
                                        <ul className="pt-list">
                                            {activeQuotes.slice(0, 3).map(quote => (
                                                <li key={quote.id}>
                                                    <button type="button" onClick={() => setPanel({ kind: 'quote', quote })}>
                                                        <span className="pt-list-main"><strong>{quoteNumber(quote)}</strong><span>{quoteSummary(quote)}</span></span>
                                                        <span className="pt-list-side"><span>{quote.totalAmount ? formatPrice(Number(quote.totalAmount)) : 'Awaiting price'}</span><Status value={quote.status} /></span>
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : listState(isLoadingQuotes, 'No active quotations.')}
                                </section>
                            </div>
                        </>
                    )}

                    {activeTab === 'products' && (
                        <>
                            <div className="pt-page-head"><h1>Products &amp; dealer pricing</h1></div>
                            <section className="dlr-feature dlr-feature--split">
                                <div className="dlr-feature-copy">
                                    <h2>Dealer price list coming soon</h2>
                                    <p>Your {tier.name} partner discount is {tier.discount}%.</p>
                                    <div className="dlr-actions">
                                        <Link to="/catalog" className="pt-btn pt-btn--primary"><Plus aria-hidden="true" /> Browse laminate catalogue</Link>
                                        <button type="button" className="pt-link pt-link--lg" onClick={openQuoteForm}>Request a quote <ArrowRight aria-hidden="true" /></button>
                                    </div>
                                </div>
                                <img className="dlr-feature-photo" src="/editorial/quote/project-samples.webp" width="689" height="438" alt="" />
                            </section>
                        </>
                    )}

                    {activeTab === 'orders' && (
                        <>
                            <div className="pt-page-head"><h1>My orders</h1></div>
                            {orders.length > 0 ? (
                                <section className="pt-card">
                                    <div className="pt-table-wrap">
                                        <table className="pt-table">
                                            <thead>
                                                <tr><th scope="col">Order</th><th scope="col">Date</th><th scope="col">Items</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col">Payment</th><th scope="col"><span className="pt-sr-only">Actions</span></th></tr>
                                            </thead>
                                            <tbody>
                                                {orders.map(order => (
                                                    <tr key={order.id}>
                                                        <td><strong>{orderNumber(order)}</strong></td>
                                                        <td>{formatDate(order.createdAt)}</td>
                                                        <td>{order.items?.length || 0}</td>
                                                        <td>{formatPrice(Number(order.totalAmount || 0))}</td>
                                                        <td><Status value={order.status} /></td>
                                                        <td><Status value={order.paymentStatus} /></td>
                                                        <td className="pt-cell-action"><button type="button" className="pt-link" onClick={() => openOrder(order)}>View <ArrowRight aria-hidden="true" /></button></td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </section>
                            ) : isLoadingOrders ? listState(true, '') : (
                                <section className="dlr-feature dlr-feature--photo">
                                    <div className="dlr-feature-copy dlr-feature-copy--icon">
                                        <span className="dlr-feature-icon"><Package aria-hidden="true" /></span>
                                        <div>
                                            <h2>No orders yet</h2>
                                            <p>Your order status and payment details will appear here.</p>
                                            <Link to="/catalog" className="pt-btn pt-btn--primary">Browse laminates</Link>
                                        </div>
                                    </div>
                                    <img className="dlr-feature-photo" src="/editorial/basket/cart-samples.webp" width="958" height="589" alt="" />
                                </section>
                            )}
                        </>
                    )}

                    {activeTab === 'quotes' && (
                        <>
                            <div className="pt-page-head">
                                <h1>Quotations</h1>
                                {quotes.length > 0 && <button type="button" className="pt-btn pt-btn--primary" onClick={openQuoteForm}><Plus aria-hidden="true" /> Request a quote</button>}
                            </div>
                            {quotes.length > 0 ? (
                                <section className="pt-card">
                                    <div className="pt-table-wrap">
                                        <table className="pt-table">
                                            <thead>
                                                <tr><th scope="col">Quote</th><th scope="col">Date</th><th scope="col">Products</th><th scope="col">Quantity</th><th scope="col">Estimate</th><th scope="col">Status</th><th scope="col"><span className="pt-sr-only">Actions</span></th></tr>
                                            </thead>
                                            <tbody>
                                                {quotes.map(quote => (
                                                    <tr key={quote.id}>
                                                        <td><strong>{quoteNumber(quote)}</strong></td>
                                                        <td>{formatDate(quote.createdAt)}</td>
                                                        <td className="pt-cell-clip">{quoteSummary(quote)}</td>
                                                        <td>{quoteQty(quote)} sheets</td>
                                                        <td>{quote.totalAmount ? formatPrice(Number(quote.totalAmount)) : '—'}</td>
                                                        <td><Status value={quote.status} /></td>
                                                        <td className="pt-cell-action">
                                                            {quote.status === 'APPROVED' && <button type="button" className="pt-btn pt-btn--primary pt-btn--sm" onClick={() => setConfirmQuote(quote)}>Convert to order</button>}
                                                            <button type="button" className="pt-link" onClick={() => setPanel({ kind: 'quote', quote })}>View <ArrowRight aria-hidden="true" /></button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </section>
                            ) : isLoadingQuotes ? listState(true, '') : (
                                <section className="dlr-feature dlr-feature--art">
                                    <QuoteArt />
                                    <div className="dlr-feature-copy">
                                        <h2>No quotes yet</h2>
                                        <p>Request pricing for a laminate, quantity and delivery timeline.</p>
                                        <button type="button" className="pt-btn pt-btn--primary" onClick={openQuoteForm}><Plus aria-hidden="true" /> Request a quote</button>
                                    </div>
                                </section>
                            )}
                        </>
                    )}

                    {activeTab === 'inventory' && (
                        <>
                            <div className="pt-page-head"><h1>Stock status</h1></div>
                            <section className="dlr-feature dlr-feature--art">
                                <span className="dlr-sheets-tile"><SheetsArt /></span>
                                <div className="dlr-feature-copy">
                                    <h2>Stock information unavailable</h2>
                                    <p>Request a quote to check availability for a specific laminate.</p>
                                    <button type="button" className="pt-btn pt-btn--primary" onClick={openQuoteForm}>Request a quote <ArrowRight aria-hidden="true" /></button>
                                </div>
                            </section>
                            <button type="button" className="pt-link pt-link--lg dlr-back" onClick={() => goTo('overview')}>Back to dashboard <ArrowRight aria-hidden="true" /></button>
                        </>
                    )}

                    {activeTab === 'partner' && (
                        <>
                            <div className="pt-page-head"><h1>Partner program</h1></div>
                            <section className="dlr-tier-summary" aria-label="Your partner status">
                                <h2>{tier.name} partner</h2>
                                <div><span>Dealer discount</span><strong>{tier.discount}%</strong></div>
                                <div><span>Credit limit</span><strong>{formatPrice(creditLimit)}</strong></div>
                                <div className="dlr-tier-progress">
                                    {nextTier ? (
                                        <>
                                            <span>{formatLakh(toNextTier)} to reach {nextTier.name}</span>
                                            <span className="dlr-progress" role="progressbar" aria-label={`Progress to ${nextTier.name}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(tierProgress)}><span style={{ width: `${tierProgress}%` }} /></span>
                                        </>
                                    ) : <span>You’re on our highest tier.</span>}
                                </div>
                            </section>

                            <section className="dlr-section">
                                <h2 className="dlr-section-title">Compare tiers</h2>
                                <div className="pt-card pt-table-wrap">
                                    <table className="pt-table dlr-table--tiers">
                                        <thead>
                                            <tr><th scope="col">Tier</th><th scope="col">Credit limit</th><th scope="col">Discount</th><th scope="col">Savings on ₹1 lakh</th></tr>
                                        </thead>
                                        <tbody>
                                            {TIERS.map(t => (
                                                <tr key={t.name} className={t.name === tier.name ? 'is-current' : undefined}>
                                                    <th scope="row">{t.name}{t.name === tier.name && <span className="dlr-current">Current</span>}</th>
                                                    <td>{t.range}</td>
                                                    <td className="dlr-num">{t.discount}%</td>
                                                    <td className="dlr-num">{formatPrice(t.discount * 1000)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </section>

                            <section className="dlr-section">
                                <h2 className="dlr-section-title">Partner benefits</h2>
                                <ul className="pt-card dlr-benefits">
                                    {BENEFITS.map(({ icon: Icon, title, text }) => (
                                        <li key={title}>
                                            <Icon aria-hidden="true" />
                                            <span><strong>{title}</strong><span>{text}</span></span>
                                        </li>
                                    ))}
                                </ul>
                            </section>

                            <section className="dlr-next-tier">
                                <div>
                                    <h2>{nextTier ? `Move toward ${nextTier.name}` : 'You’re a Gold partner'}</h2>
                                    <p>{nextTier ? `${nextTier.name} starts at a ${formatLakh(nextTier.min)} credit limit.` : `You get our highest dealer discount of ${tier.discount}%.`}</p>
                                </div>
                                <button type="button" className="pt-btn pt-btn--light" onClick={() => setPanel({ kind: 'credit' })}>Request credit increase</button>
                            </section>
                        </>
                    )}

                    {activeTab === 'settings' && (
                        <>
                            <div className="pt-page-head"><h1>Account settings</h1></div>
                            <form className="pt-settings" onSubmit={handleSaveProfile}>
                                <div className="pt-settings-grid">
                                    <fieldset className="pt-card pt-fieldset">
                                        <legend>Contact details</legend>
                                        <label className="pt-field">
                                            <span>Full name</span>
                                            <input name="name" autoComplete="name" value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} required />
                                        </label>
                                        <label className="pt-field">
                                            <span>Phone number</span>
                                            <input type="tel" name="phone" autoComplete="tel" value={profile.phone} onChange={e => setProfile({ ...profile, phone: e.target.value })} />
                                        </label>
                                    </fieldset>
                                    <fieldset className="pt-card pt-fieldset">
                                        <legend>Business details</legend>
                                        <label className="pt-field">
                                            <span>Company name</span>
                                            <input name="companyName" autoComplete="organization" value={profile.companyName} onChange={e => setProfile({ ...profile, companyName: e.target.value })} />
                                        </label>
                                        <label className="pt-field">
                                            <span>GSTIN</span>
                                            <input name="gstNumber" autoComplete="off" spellCheck={false} value={profile.gstNumber} onChange={e => setProfile({ ...profile, gstNumber: e.target.value.toUpperCase() })} />
                                        </label>
                                    </fieldset>
                                </div>
                                <div className="pt-readonly">
                                    <span>Sign-in email</span>
                                    <strong>{user?.email}</strong>
                                    <small>Read only</small>
                                </div>
                                <div className="pt-settings-foot">
                                    <button type="submit" className="pt-btn pt-btn--primary pt-btn--wide" disabled={isSavingProfile}>{isSavingProfile ? 'Saving…' : 'Save profile'}</button>
                                </div>
                            </form>
                        </>
                    )}

                {panel?.kind === 'quote-new' && (
                    <Drawer
                        id="pt-quote-new"
                        title="Request a quote"
                        onClose={() => setPanel(null)}
                        onSubmit={handleCreateQuote}
                        footer={<>
                            <button type="button" className="pt-btn pt-btn--ghost" onClick={() => setPanel(null)}>Cancel</button>
                            <button type="submit" className="pt-btn pt-btn--primary" disabled={isSubmittingQuote}>{isSubmittingQuote ? 'Sending…' : 'Submit quote request'}</button>
                        </>}
                    >
                        <section className="pt-drawer-section">
                            <div className="pt-drawer-section-head"><h3>Business details</h3><span className="pt-tag">From your profile</span></div>
                            <dl className="pt-facts">
                                <div><dt>Company</dt><dd>{user?.companyName || '—'}</dd></div>
                                <div><dt>GSTIN</dt><dd>{user?.gstNumber || '—'}</dd></div>
                                <div><dt>Contact</dt><dd>{user?.name || '—'}</dd></div>
                                <div><dt>Phone</dt><dd>{user?.phone || '—'}</dd></div>
                            </dl>
                        </section>
                        <section className="pt-drawer-section">
                            <div className="pt-drawer-section-head"><h3>Product requirements</h3></div>
                            <label className="pt-field pt-field--plain">
                                <span>Product</span>
                                <select value={quoteForm.productId} onChange={e => setQuoteForm({ ...quoteForm, productId: e.target.value })} required>
                                    <option value="">{products.length ? 'Select a product' : 'No products available'}</option>
                                    {products.map(p => <option key={p.id} value={p.id}>{p.name}{p.sku ? ` (${p.sku})` : ''}</option>)}
                                </select>
                            </label>
                            <div className="pt-field-row">
                                <label className="pt-field pt-field--plain">
                                    <span>Quantity (sheets)</span>
                                    <input type="number" inputMode="numeric" min="1" value={quoteForm.quantity} onChange={e => setQuoteForm({ ...quoteForm, quantity: e.target.value })} required />
                                </label>
                                <label className="pt-field pt-field--plain">
                                    <span>Timeline</span>
                                    <select value={quoteForm.timeline} onChange={e => setQuoteForm({ ...quoteForm, timeline: e.target.value })}>
                                        <option value="">Select timeline</option>
                                        {TIMELINES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                    </select>
                                </label>
                            </div>
                            <label className="pt-field pt-field--plain">
                                <span>Additional notes (optional)</span>
                                <textarea rows={4} placeholder="Any specific requirements or instructions" value={quoteForm.notes} onChange={e => setQuoteForm({ ...quoteForm, notes: e.target.value })} />
                            </label>
                        </section>
                    </Drawer>
                )}

                {panel?.kind === 'quote' && (
                    <Drawer
                        id="pt-quote"
                        title={`Quote ${quoteNumber(panel.quote)}`}
                        onClose={() => setPanel(null)}
                        footer={<>
                            <button type="button" className="pt-btn pt-btn--ghost" onClick={() => setPanel(null)}>Close</button>
                            {panel.quote.status === 'APPROVED' && <button type="button" className="pt-btn pt-btn--primary" onClick={() => setConfirmQuote(panel.quote)}>Convert to order</button>}
                        </>}
                    >
                        <dl className="pt-facts pt-facts--three">
                            <div><dt>Status</dt><dd><Status value={panel.quote.status} /></dd></div>
                            <div><dt>Requested</dt><dd>{formatDate(panel.quote.createdAt)}</dd></div>
                            <div><dt>Estimate</dt><dd>{panel.quote.totalAmount ? formatPrice(Number(panel.quote.totalAmount)) : 'Awaiting price'}</dd></div>
                        </dl>
                        <section className="pt-drawer-section">
                            <div className="pt-drawer-section-head"><h3>Items</h3></div>
                            <div className="pt-table-wrap pt-table-wrap--boxed">
                                <table className="pt-table pt-table--compact">
                                    <thead><tr><th scope="col">Product</th><th scope="col">Quantity</th><th scope="col">Price</th><th scope="col">Total</th></tr></thead>
                                    <tbody>
                                        {(panel.quote.items || []).map((item: any) => (
                                            <tr key={item.id}>
                                                <td>{item.product?.name || 'Custom product'}{item.product?.productCode && <small className="pt-sku">{item.product.productCode}</small>}</td>
                                                <td>{item.requestedQty} sheets</td>
                                                <td>{item.quotedPrice ? formatPrice(Number(item.quotedPrice)) : 'Pending'}</td>
                                                <td>{item.quotedPrice ? formatPrice(Number(item.quotedPrice) * Number(item.requestedQty)) : 'Pending'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                        {panel.quote.notes && (
                            <section className="pt-drawer-section">
                                <div className="pt-drawer-section-head"><h3>Your notes</h3></div>
                                <p className="pt-note">{panel.quote.notes}</p>
                            </section>
                        )}
                        {panel.quote.adminNotes && (
                            <section className="pt-drawer-section">
                                <div className="pt-drawer-section-head"><h3>Reply from Homelia</h3></div>
                                <p className="pt-note pt-note--reply">{panel.quote.adminNotes}</p>
                            </section>
                        )}
                    </Drawer>
                )}

                {panel?.kind === 'order' && (
                    <Drawer
                        id="pt-order"
                        title={`Order ${orderNumber(panel.order)}`}
                        onClose={() => setPanel(null)}
                        footer={<button type="button" className="pt-btn pt-btn--ghost" onClick={() => setPanel(null)}>Close</button>}
                    >
                        <dl className="pt-facts pt-facts--three">
                            <div><dt>Status</dt><dd><Status value={panel.order.status} /></dd></div>
                            <div><dt>Payment</dt><dd><Status value={panel.order.paymentStatus} /></dd></div>
                            <div><dt>Placed</dt><dd>{formatDate(panel.order.createdAt)}</dd></div>
                        </dl>
                        <section className="pt-drawer-section">
                            <div className="pt-drawer-section-head"><h3>Items</h3></div>
                            <div className="pt-table-wrap pt-table-wrap--boxed">
                                <table className="pt-table pt-table--compact">
                                    <thead><tr><th scope="col">Product</th><th scope="col">Quantity</th><th scope="col">Unit price</th><th scope="col">Total</th></tr></thead>
                                    <tbody>
                                        {(panel.order.items || []).map((item: any) => (
                                            <tr key={item.id}>
                                                <td>{item.product?.name || 'Product'}</td>
                                                <td>{item.quantity} sheets</td>
                                                <td>{formatPrice(Number(item.unitPrice || 0))}</td>
                                                <td>{formatPrice(Number(item.totalPrice || 0))}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                        <section className="pt-drawer-section">
                            <div className="pt-drawer-section-head"><h3>Summary</h3></div>
                            <dl className="pt-totals">
                                <div><dt>Subtotal</dt><dd>{formatPrice(Number(panel.order.subtotal || 0))}</dd></div>
                                <div><dt>Freight</dt><dd>{formatPrice(Number(panel.order.freightCharges || 0))}</dd></div>
                                <div><dt>Tax</dt><dd>{formatPrice(Number(panel.order.totalTax || 0))}</dd></div>
                                <div className="pt-totals-grand"><dt>Total</dt><dd>{formatPrice(Number(panel.order.totalAmount || 0))}</dd></div>
                            </dl>
                        </section>
                        {panel.order.shippingAddress && (
                            <section className="pt-drawer-section">
                                <div className="pt-drawer-section-head"><h3>Delivery address</h3></div>
                                <p className="pt-note">
                                    {formatAddress(panel.order.shippingAddress)}
                                </p>
                            </section>
                        )}
                    </Drawer>
                )}

                {panel?.kind === 'credit' && (
                    <Drawer
                        id="dlr-credit"
                        title="Request credit increase"
                        onClose={() => setPanel(null)}
                        onSubmit={handleRequestCredit}
                        footer={<>
                            <button type="button" className="pt-btn pt-btn--ghost" onClick={() => setPanel(null)}>Cancel</button>
                            <button type="submit" className="pt-btn pt-btn--primary" disabled={isSubmittingCredit}>{isSubmittingCredit ? 'Sending…' : 'Send request'}</button>
                        </>}
                    >
                        <dl className="pt-facts">
                            <div><dt>Current limit</dt><dd>{formatPrice(creditLimit)}</dd></div>
                            <div><dt>Tier</dt><dd>{tier.name} · {tier.discount}% discount</dd></div>
                        </dl>
                        <section className="pt-drawer-section">
                            <label className="pt-field pt-field--plain">
                                <span>New credit limit (₹)</span>
                                <input type="number" inputMode="numeric" min="1" placeholder="Total limit you need" value={creditAmount} onChange={e => setCreditAmount(e.target.value)} required />
                            </label>
                            {nextTier && <p className="pt-hint">{nextTier.name} starts at {formatLakh(nextTier.min)}.</p>}
                            <label className="pt-field pt-field--plain">
                                <span>Reason (optional)</span>
                                <textarea rows={3} placeholder="For example, expected monthly order volume" value={creditNotes} onChange={e => setCreditNotes(e.target.value)} />
                            </label>
                        </section>
                        {creditRequests.length > 0 && (
                            <section className="pt-drawer-section">
                                <div className="pt-drawer-section-head"><h3>Previous requests</h3></div>
                                <ul className="pt-history">
                                    {creditRequests.slice(0, 5).map(req => (
                                        <li key={req.id}>
                                            <span><strong>{formatPrice(Number(req.amount || 0))}</strong><span>{formatDate(req.createdAt)}</span></span>
                                            <Status value={req.status} />
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </Drawer>
                )}

                {confirmQuote && (
                    <ConvertQuoteDialog quoteNumber={quoteNumber(confirmQuote)} initial={initialDeliveryAddress(user?.shippingAddress, user?.companyName || user?.name, user?.phone)} busy={isConverting} error={convertError} onCancel={() => { setConfirmQuote(null); setConvertError(null); }} onConfirm={executeConversion} />
                )}

                <Toast toast={toast} onDismiss={dismiss} />
            </PortalShell>
        </>
    );
};

export default DealerDashboard;
