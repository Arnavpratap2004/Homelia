import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
    AlertCircle,
    ArrowRight,
    Boxes,
    CalendarDays,
    Check,
    Clock,
    Coins,
    FileText,
    Gift,
    House,
    LogOut,
    Menu,
    Package,
    Plus,
    Settings,
    ShoppingCart,
    TrendingUp,
    UserRound,
    UsersRound,
    X,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authApi, quotesApi, productsApi, ordersApi, creditApi } from '../../api';
import { formatPrice } from '../../data/products';
import { editorialImage } from '../../data/storefront';
import './DealerDashboard.css';

type Tab = 'overview' | 'products' | 'orders' | 'quotes' | 'inventory' | 'partner' | 'settings';

const NAV: { id: Tab; label: string; icon: LucideIcon }[] = [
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

function formatDate(value?: string) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function initialsOf(name?: string) {
    const letters = (name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0].toUpperCase()).join('');
    return letters || 'D';
}

function toList(data: unknown): any[] {
    if (Array.isArray(data)) return data;
    const nested = (data as { data?: unknown } | null)?.data;
    return Array.isArray(nested) ? nested : [];
}

function Status({ value }: { value?: string }) {
    const status = (value || 'PENDING').toUpperCase();
    const tone =
        ['APPROVED', 'CONFIRMED', 'DELIVERED', 'PAID', 'SUCCESS'].includes(status) ? 'good'
            : ['REJECTED', 'CANCELLED', 'FAILED', 'EXPIRED'].includes(status) ? 'bad'
                : ['QUOTED', 'INVOICED', 'SHIPPED', 'CONVERTED'].includes(status) ? 'info'
                    : ['REFUNDED'].includes(status) ? 'neutral' : 'wait';
    const label = status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ');
    return <span className={`dlr-status dlr-status--${tone}`}>{label}</span>;
}

/* Line drawings used in the empty states */
function QuoteArt() {
    const sheet = (offset: number) => (
        <g key={offset}>
            <path d={`M20 ${109 + offset}v5l44 20 44-20v-5`} fill="var(--dlr-paper)" />
            <path d={`M20 ${109 + offset}l44-20 44 20-44 20z`} fill="var(--dlr-paper)" />
        </g>
    );
    return (
        <svg className="dlr-art" viewBox="0 0 190 170" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M80 10h62l26 26v112H80z" fill="var(--dlr-paper)" />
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
                    <path d={`M14 ${38 + offset}v4l46 20 46-20v-4`} fill="var(--dlr-tile)" />
                    <path d={`M14 ${38 + offset}l46-20 46 20-46 20z`} fill="var(--dlr-tile)" />
                </g>
            ))}
        </svg>
    );
}

/* Side panel used for every form and detail view */
function Drawer({ id, title, onClose, children, footer, onSubmit }: {
    id: string;
    title: string;
    onClose: () => void;
    children: ReactNode;
    footer: ReactNode;
    onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
    const closeRef = useRef<HTMLButtonElement>(null);
    useEffect(() => { closeRef.current?.focus(); }, []);
    const content = (
        <>
            <div className="dlr-drawer-body">{children}</div>
            <footer className="dlr-drawer-foot">{footer}</footer>
        </>
    );
    return (
        <div className="dlr-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
            <section className="dlr-drawer" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}>
                <header className="dlr-drawer-head">
                    <h2 id={`${id}-title`}>{title}</h2>
                    <button ref={closeRef} type="button" className="dlr-icon-btn" onClick={onClose} aria-label="Close"><X aria-hidden="true" /></button>
                </header>
                {onSubmit
                    ? <form className="dlr-drawer-frame" onSubmit={onSubmit}>{content}</form>
                    : <div className="dlr-drawer-frame">{content}</div>}
            </section>
        </div>
    );
}

type Panel = { kind: 'quote-new' } | { kind: 'quote'; quote: any } | { kind: 'order'; order: any } | { kind: 'credit' } | null;

const emptyQuoteForm = { productId: '', quantity: '100', timeline: '', notes: '' };

const DealerDashboard = () => {
    const { user, logout, refreshUser } = useAuth();
    const [activeTab, setActiveTab] = useState<Tab>('overview');
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [panel, setPanel] = useState<Panel>(null);
    const [confirmQuote, setConfirmQuote] = useState<any>(null);
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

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

    const notify = (message: string, type: 'success' | 'error' = 'success') => setToast({ message, type });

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
            const response = await productsApi.list({ limit: 50 });
            if (response.success) setProducts(toList(response.data).map((p: any) => ({ id: p.id, name: p.name, sku: p.sku || '' })));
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

    useEffect(() => {
        if (!toast) return;
        const timer = window.setTimeout(() => setToast(null), 5000);
        return () => window.clearTimeout(timer);
    }, [toast]);

    // Escape closes the top-most layer first
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            if (confirmQuote) { if (!isConverting) setConfirmQuote(null); }
            else if (panel) setPanel(null);
            else setSidebarOpen(false);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [confirmQuote, panel, isConverting]);

    // Stop the page scrolling behind an open panel
    useEffect(() => {
        if (!panel && !confirmQuote) return;
        const previous = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = previous; };
    }, [panel, confirmQuote]);

    const creditLimit = user?.creditLimit != null ? Number(user.creditLimit) || 0 : 0;
    const tier = tierFor(creditLimit);
    const nextTier = nextTierAfter(tier.name);
    const toNextTier = nextTier ? Math.max(0, nextTier.min - creditLimit) : 0;
    const tierProgress = nextTier ? Math.min(100, Math.max(0, ((creditLimit - tier.min) / (nextTier.min - tier.min)) * 100)) : 100;

    const totalPurchases = orders.reduce((sum, o) => sum + Number(o.totalAmount || 0), 0);
    const pendingOrders = orders.filter(o => o.status === 'PENDING' || o.status === 'PROCESSING').length;
    const activeQuotes = quotes.filter(q => !INACTIVE_QUOTES.includes(q.status));
    const initials = initialsOf(user?.name);
    const tabLabel = NAV.find(item => item.id === activeTab)?.label ?? 'Dashboard';

    const goTo = (tab: Tab) => {
        setActiveTab(tab);
        setSidebarOpen(false);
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
            const name = product?.name.toLowerCase() || '';
            const brand = name.includes('durian') ? 'durian' : name.includes('rockstar') ? 'rockstar' : '';
            const timeline = TIMELINES.find(t => t.value === quoteForm.timeline)?.value || '';
            const response = await quotesApi.create({
                items: [{ productId: quoteForm.productId, requestedQty: Number(quoteForm.quantity) }],
                notes: `Brand: ${brand}\nTimeline: ${timeline}\nNotes: ${quoteForm.notes}`,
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

    const executeConversion = async () => {
        if (!confirmQuote) return;
        setIsConverting(true);
        const fallback = { street: 'Refer to profile', city: 'Refer to profile', state: 'Refer to profile', zip: '000000' };
        try {
            const response = await quotesApi.convertToOrder(confirmQuote.id, {
                shippingAddress: user?.shippingAddress || fallback,
                billingAddress: user?.billingAddress || fallback,
            });
            if (response.success) {
                setConfirmQuote(null);
                setPanel(null);
                notify('Quote converted to an order.');
                fetchQuotes();
                fetchOrders();
                goTo('orders');
            } else {
                notify(response.message || 'Could not convert this quote. Please try again.', 'error');
            }
        } catch (error: any) {
            console.error('Error converting quote:', error);
            notify(error?.message || 'Could not convert this quote. Please try again.', 'error');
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

    const listState = (loading: boolean, text: string) => <p className="dlr-list-empty">{loading ? 'Loading…' : text}</p>;

    return (
        <div className="dealer-dashboard">
            <div className={`dlr-scrim ${sidebarOpen ? 'is-open' : ''}`} onClick={() => setSidebarOpen(false)} aria-hidden="true" />

            <aside className={`dlr-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Dealer portal">
                <div className="dlr-brand">
                    <img src={editorialImage('homelia-wordmark-light')} width="480" height="210" alt="Homelia" />
                    <span>Dealer portal</span>
                </div>
                {user?.companyName && <p className="dlr-company">{user.companyName}</p>}
                <nav className="dlr-nav" aria-label="Dealer sections">
                    <ul>
                        {NAV.map(({ id, label, icon: Icon }) => (
                            <li key={id}>
                                <button type="button" className={`dlr-nav-item ${activeTab === id ? 'is-active' : ''}`} aria-current={activeTab === id ? 'page' : undefined} onClick={() => goTo(id)}>
                                    <Icon aria-hidden="true" /> {label}
                                    {id === 'orders' && pendingOrders > 0 && <span className="dlr-nav-count" aria-label={`${pendingOrders} pending`}>{pendingOrders}</span>}
                                </button>
                            </li>
                        ))}
                    </ul>
                </nav>
                <div className="dlr-sidebar-foot">
                    <div className="dlr-user">
                        <span className="dlr-avatar" aria-hidden="true">{initials}</span>
                        <strong>{user?.name || 'Dealer'}</strong>
                    </div>
                    <button type="button" className="dlr-nav-item" onClick={handleLogout}><LogOut aria-hidden="true" /> Sign out</button>
                </div>
            </aside>

            <div className="dlr-main">
                <header className="dlr-topbar">
                    <button type="button" className="dlr-menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open menu" aria-expanded={sidebarOpen}><Menu aria-hidden="true" /></button>
                    <nav className="dlr-crumb" aria-label="Breadcrumb">
                        <span>Dealer portal</span>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">{tabLabel}</span>
                    </nav>
                    <button type="button" className="dlr-avatar dlr-avatar--button" onClick={() => goTo('settings')} aria-label="Account settings">{initials}</button>
                </header>

                <main className="dlr-content">
                    {activeTab === 'overview' && (
                        <>
                            <div className="dlr-page-head">
                                <div>
                                    <h1>Dealer dashboard</h1>
                                    <p>Welcome back, {user?.name || 'partner'}.</p>
                                </div>
                                <Link to="/catalog" className="dlr-btn dlr-btn--primary"><Plus aria-hidden="true" /> Place new order</Link>
                            </div>

                            <div className="dlr-hero">
                                <section className="dlr-tier-banner" aria-label="Partner tier">
                                    <div>
                                        <h2>{tier.name} partner</h2>
                                        <p>{tier.discount}% dealer discount</p>
                                    </div>
                                    <img src={editorialImage('material-study')} width="718" height="354" alt="" />
                                </section>
                                <section className="dlr-credit" aria-labelledby="dlr-credit-title">
                                    <h2 id="dlr-credit-title">Available credit</h2>
                                    <p className="dlr-credit-value">{formatPrice(creditLimit)}</p>
                                    <button type="button" className="dlr-credit-link" onClick={() => setPanel({ kind: 'credit' })}>Request increase <ArrowRight aria-hidden="true" /></button>
                                </section>
                            </div>

                            <section className="dlr-card dlr-stats" aria-label="Order summary">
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
                                <section className="dlr-card">
                                    <header className="dlr-card-head">
                                        <h2>Recent orders</h2>
                                        <button type="button" className="dlr-link" onClick={() => goTo('orders')}>View orders <ArrowRight aria-hidden="true" /></button>
                                    </header>
                                    {orders.length > 0 ? (
                                        <ul className="dlr-list">
                                            {orders.slice(0, 3).map(order => (
                                                <li key={order.id}>
                                                    <button type="button" onClick={() => setPanel({ kind: 'order', order })}>
                                                        <span className="dlr-list-main"><strong>{orderNumber(order)}</strong><span>{formatDate(order.createdAt)}</span></span>
                                                        <span className="dlr-list-side"><span>{formatPrice(Number(order.totalAmount || 0))}</span><Status value={order.status} /></span>
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    ) : listState(isLoadingOrders, 'No orders yet.')}
                                </section>
                                <section className="dlr-card">
                                    <header className="dlr-card-head">
                                        <h2>Active quotations</h2>
                                        <button type="button" className="dlr-link" onClick={openQuoteForm}>Request a quote <ArrowRight aria-hidden="true" /></button>
                                    </header>
                                    {activeQuotes.length > 0 ? (
                                        <ul className="dlr-list">
                                            {activeQuotes.slice(0, 3).map(quote => (
                                                <li key={quote.id}>
                                                    <button type="button" onClick={() => setPanel({ kind: 'quote', quote })}>
                                                        <span className="dlr-list-main"><strong>{quoteNumber(quote)}</strong><span>{quoteSummary(quote)}</span></span>
                                                        <span className="dlr-list-side"><span>{quote.totalAmount ? formatPrice(Number(quote.totalAmount)) : 'Awaiting price'}</span><Status value={quote.status} /></span>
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
                            <div className="dlr-page-head"><h1>Products &amp; dealer pricing</h1></div>
                            <section className="dlr-feature dlr-feature--split">
                                <div className="dlr-feature-copy">
                                    <h2>Dealer price list coming soon</h2>
                                    <p>Your {tier.name} partner discount is {tier.discount}%.</p>
                                    <div className="dlr-actions">
                                        <Link to="/catalog" className="dlr-btn dlr-btn--primary"><Plus aria-hidden="true" /> Browse laminate catalogue</Link>
                                        <button type="button" className="dlr-link dlr-link--lg" onClick={openQuoteForm}>Request a quote <ArrowRight aria-hidden="true" /></button>
                                    </div>
                                </div>
                                <img className="dlr-feature-photo" src="/editorial/quote/project-samples.webp" width="689" height="438" alt="" />
                            </section>
                        </>
                    )}

                    {activeTab === 'orders' && (
                        <>
                            <div className="dlr-page-head"><h1>My orders</h1></div>
                            {orders.length > 0 ? (
                                <section className="dlr-card">
                                    <div className="dlr-table-wrap">
                                        <table className="dlr-table">
                                            <thead>
                                                <tr><th scope="col">Order</th><th scope="col">Date</th><th scope="col">Items</th><th scope="col">Total</th><th scope="col">Status</th><th scope="col">Payment</th><th scope="col"><span className="dlr-sr-only">Actions</span></th></tr>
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
                                                        <td className="dlr-cell-action"><button type="button" className="dlr-link" onClick={() => setPanel({ kind: 'order', order })}>View <ArrowRight aria-hidden="true" /></button></td>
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
                                            <Link to="/catalog" className="dlr-btn dlr-btn--primary">Browse laminates</Link>
                                        </div>
                                    </div>
                                    <img className="dlr-feature-photo" src="/editorial/basket/cart-samples.webp" width="958" height="589" alt="" />
                                </section>
                            )}
                        </>
                    )}

                    {activeTab === 'quotes' && (
                        <>
                            <div className="dlr-page-head">
                                <h1>Quotations</h1>
                                {quotes.length > 0 && <button type="button" className="dlr-btn dlr-btn--primary" onClick={openQuoteForm}><Plus aria-hidden="true" /> Request a quote</button>}
                            </div>
                            {quotes.length > 0 ? (
                                <section className="dlr-card">
                                    <div className="dlr-table-wrap">
                                        <table className="dlr-table">
                                            <thead>
                                                <tr><th scope="col">Quote</th><th scope="col">Date</th><th scope="col">Products</th><th scope="col">Quantity</th><th scope="col">Estimate</th><th scope="col">Status</th><th scope="col"><span className="dlr-sr-only">Actions</span></th></tr>
                                            </thead>
                                            <tbody>
                                                {quotes.map(quote => (
                                                    <tr key={quote.id}>
                                                        <td><strong>{quoteNumber(quote)}</strong></td>
                                                        <td>{formatDate(quote.createdAt)}</td>
                                                        <td className="dlr-cell-clip">{quoteSummary(quote)}</td>
                                                        <td>{quoteQty(quote)} sheets</td>
                                                        <td>{quote.totalAmount ? formatPrice(Number(quote.totalAmount)) : '—'}</td>
                                                        <td><Status value={quote.status} /></td>
                                                        <td className="dlr-cell-action">
                                                            {quote.status === 'APPROVED' && <button type="button" className="dlr-btn dlr-btn--primary dlr-btn--sm" onClick={() => setConfirmQuote(quote)}>Convert to order</button>}
                                                            <button type="button" className="dlr-link" onClick={() => setPanel({ kind: 'quote', quote })}>View <ArrowRight aria-hidden="true" /></button>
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
                                        <button type="button" className="dlr-btn dlr-btn--primary" onClick={openQuoteForm}><Plus aria-hidden="true" /> Request a quote</button>
                                    </div>
                                </section>
                            )}
                        </>
                    )}

                    {activeTab === 'inventory' && (
                        <>
                            <div className="dlr-page-head"><h1>Stock status</h1></div>
                            <section className="dlr-feature dlr-feature--art">
                                <span className="dlr-sheets-tile"><SheetsArt /></span>
                                <div className="dlr-feature-copy">
                                    <h2>Stock information unavailable</h2>
                                    <p>Request a quote to check availability for a specific laminate.</p>
                                    <button type="button" className="dlr-btn dlr-btn--primary" onClick={openQuoteForm}>Request a quote <ArrowRight aria-hidden="true" /></button>
                                </div>
                            </section>
                            <button type="button" className="dlr-link dlr-link--lg dlr-back" onClick={() => goTo('overview')}>Back to dashboard <ArrowRight aria-hidden="true" /></button>
                        </>
                    )}

                    {activeTab === 'partner' && (
                        <>
                            <div className="dlr-page-head"><h1>Partner program</h1></div>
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
                                <div className="dlr-card dlr-table-wrap">
                                    <table className="dlr-table dlr-table--tiers">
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
                                <ul className="dlr-card dlr-benefits">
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
                                <button type="button" className="dlr-btn dlr-btn--light" onClick={() => setPanel({ kind: 'credit' })}>Request credit increase</button>
                            </section>
                        </>
                    )}

                    {activeTab === 'settings' && (
                        <>
                            <div className="dlr-page-head"><h1>Account settings</h1></div>
                            <form className="dlr-settings" onSubmit={handleSaveProfile}>
                                <div className="dlr-settings-grid">
                                    <fieldset className="dlr-card dlr-fieldset">
                                        <legend>Contact details</legend>
                                        <label className="dlr-field">
                                            <span>Full name</span>
                                            <input name="name" autoComplete="name" value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} required />
                                        </label>
                                        <label className="dlr-field">
                                            <span>Phone number</span>
                                            <input type="tel" name="phone" autoComplete="tel" value={profile.phone} onChange={e => setProfile({ ...profile, phone: e.target.value })} />
                                        </label>
                                    </fieldset>
                                    <fieldset className="dlr-card dlr-fieldset">
                                        <legend>Business details</legend>
                                        <label className="dlr-field">
                                            <span>Company name</span>
                                            <input name="companyName" autoComplete="organization" value={profile.companyName} onChange={e => setProfile({ ...profile, companyName: e.target.value })} />
                                        </label>
                                        <label className="dlr-field">
                                            <span>GSTIN</span>
                                            <input name="gstNumber" autoComplete="off" spellCheck={false} value={profile.gstNumber} onChange={e => setProfile({ ...profile, gstNumber: e.target.value.toUpperCase() })} />
                                        </label>
                                    </fieldset>
                                </div>
                                <div className="dlr-readonly">
                                    <span>Sign-in email</span>
                                    <strong>{user?.email}</strong>
                                    <small>Read only</small>
                                </div>
                                <div className="dlr-settings-foot">
                                    <button type="submit" className="dlr-btn dlr-btn--primary dlr-btn--wide" disabled={isSavingProfile}>{isSavingProfile ? 'Saving…' : 'Save profile'}</button>
                                </div>
                            </form>
                        </>
                    )}
                </main>
            </div>

            {panel?.kind === 'quote-new' && (
                <Drawer
                    id="dlr-quote-new"
                    title="Request a quote"
                    onClose={() => setPanel(null)}
                    onSubmit={handleCreateQuote}
                    footer={<>
                        <button type="button" className="dlr-btn dlr-btn--ghost" onClick={() => setPanel(null)}>Cancel</button>
                        <button type="submit" className="dlr-btn dlr-btn--primary" disabled={isSubmittingQuote}>{isSubmittingQuote ? 'Sending…' : 'Submit quote request'}</button>
                    </>}
                >
                    <section className="dlr-drawer-section">
                        <div className="dlr-drawer-section-head"><h3>Business details</h3><span className="dlr-tag">From your profile</span></div>
                        <dl className="dlr-facts">
                            <div><dt>Company</dt><dd>{user?.companyName || '—'}</dd></div>
                            <div><dt>GSTIN</dt><dd>{user?.gstNumber || '—'}</dd></div>
                            <div><dt>Contact</dt><dd>{user?.name || '—'}</dd></div>
                            <div><dt>Phone</dt><dd>{user?.phone || '—'}</dd></div>
                        </dl>
                    </section>
                    <section className="dlr-drawer-section">
                        <div className="dlr-drawer-section-head"><h3>Product requirements</h3></div>
                        <label className="dlr-field dlr-field--plain">
                            <span>Product</span>
                            <select value={quoteForm.productId} onChange={e => setQuoteForm({ ...quoteForm, productId: e.target.value })} required>
                                <option value="">{products.length ? 'Select a product' : 'No products available'}</option>
                                {products.map(p => <option key={p.id} value={p.id}>{p.name}{p.sku ? ` (${p.sku})` : ''}</option>)}
                            </select>
                        </label>
                        <div className="dlr-field-row">
                            <label className="dlr-field dlr-field--plain">
                                <span>Quantity (sheets)</span>
                                <input type="number" inputMode="numeric" min="1" value={quoteForm.quantity} onChange={e => setQuoteForm({ ...quoteForm, quantity: e.target.value })} required />
                            </label>
                            <label className="dlr-field dlr-field--plain">
                                <span>Timeline</span>
                                <select value={quoteForm.timeline} onChange={e => setQuoteForm({ ...quoteForm, timeline: e.target.value })}>
                                    <option value="">Select timeline</option>
                                    {TIMELINES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                            </label>
                        </div>
                        <label className="dlr-field dlr-field--plain">
                            <span>Additional notes (optional)</span>
                            <textarea rows={4} placeholder="Any specific requirements or instructions" value={quoteForm.notes} onChange={e => setQuoteForm({ ...quoteForm, notes: e.target.value })} />
                        </label>
                    </section>
                </Drawer>
            )}

            {panel?.kind === 'quote' && (
                <Drawer
                    id="dlr-quote"
                    title={`Quote ${quoteNumber(panel.quote)}`}
                    onClose={() => setPanel(null)}
                    footer={<>
                        <button type="button" className="dlr-btn dlr-btn--ghost" onClick={() => setPanel(null)}>Close</button>
                        {panel.quote.status === 'APPROVED' && <button type="button" className="dlr-btn dlr-btn--primary" onClick={() => setConfirmQuote(panel.quote)}>Convert to order</button>}
                    </>}
                >
                    <dl className="dlr-facts dlr-facts--three">
                        <div><dt>Status</dt><dd><Status value={panel.quote.status} /></dd></div>
                        <div><dt>Requested</dt><dd>{formatDate(panel.quote.createdAt)}</dd></div>
                        <div><dt>Estimate</dt><dd>{panel.quote.totalAmount ? formatPrice(Number(panel.quote.totalAmount)) : 'Awaiting price'}</dd></div>
                    </dl>
                    <section className="dlr-drawer-section">
                        <div className="dlr-drawer-section-head"><h3>Items</h3></div>
                        <div className="dlr-table-wrap dlr-table-wrap--boxed">
                            <table className="dlr-table dlr-table--compact">
                                <thead><tr><th scope="col">Product</th><th scope="col">Quantity</th><th scope="col">Price</th><th scope="col">Total</th></tr></thead>
                                <tbody>
                                    {(panel.quote.items || []).map((item: any) => (
                                        <tr key={item.id}>
                                            <td>{item.product?.name || 'Custom product'}{item.product?.sku && <small className="dlr-sku">{item.product.sku}</small>}</td>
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
                        <section className="dlr-drawer-section">
                            <div className="dlr-drawer-section-head"><h3>Your notes</h3></div>
                            <p className="dlr-note">{panel.quote.notes}</p>
                        </section>
                    )}
                    {panel.quote.adminNotes && (
                        <section className="dlr-drawer-section">
                            <div className="dlr-drawer-section-head"><h3>Reply from Homelia</h3></div>
                            <p className="dlr-note dlr-note--reply">{panel.quote.adminNotes}</p>
                        </section>
                    )}
                </Drawer>
            )}

            {panel?.kind === 'order' && (
                <Drawer
                    id="dlr-order"
                    title={`Order ${orderNumber(panel.order)}`}
                    onClose={() => setPanel(null)}
                    footer={<button type="button" className="dlr-btn dlr-btn--ghost" onClick={() => setPanel(null)}>Close</button>}
                >
                    <dl className="dlr-facts dlr-facts--three">
                        <div><dt>Status</dt><dd><Status value={panel.order.status} /></dd></div>
                        <div><dt>Payment</dt><dd><Status value={panel.order.paymentStatus} /></dd></div>
                        <div><dt>Placed</dt><dd>{formatDate(panel.order.createdAt)}</dd></div>
                    </dl>
                    <section className="dlr-drawer-section">
                        <div className="dlr-drawer-section-head"><h3>Items</h3></div>
                        <div className="dlr-table-wrap dlr-table-wrap--boxed">
                            <table className="dlr-table dlr-table--compact">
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
                    <section className="dlr-drawer-section">
                        <div className="dlr-drawer-section-head"><h3>Summary</h3></div>
                        <dl className="dlr-totals">
                            <div><dt>Subtotal</dt><dd>{formatPrice(Number(panel.order.subtotal || 0))}</dd></div>
                            <div><dt>Freight</dt><dd>{formatPrice(Number(panel.order.freightCharges || 0))}</dd></div>
                            <div><dt>Tax</dt><dd>{formatPrice(Number(panel.order.totalTax || 0))}</dd></div>
                            <div className="dlr-totals-grand"><dt>Total</dt><dd>{formatPrice(Number(panel.order.totalAmount || 0))}</dd></div>
                        </dl>
                    </section>
                    {panel.order.shippingAddress && (
                        <section className="dlr-drawer-section">
                            <div className="dlr-drawer-section-head"><h3>Delivery address</h3></div>
                            <p className="dlr-note">
                                {panel.order.shippingAddress.street}<br />
                                {[panel.order.shippingAddress.city, panel.order.shippingAddress.state].filter(Boolean).join(', ')}{panel.order.shippingAddress.zip ? ` ${panel.order.shippingAddress.zip}` : ''}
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
                        <button type="button" className="dlr-btn dlr-btn--ghost" onClick={() => setPanel(null)}>Cancel</button>
                        <button type="submit" className="dlr-btn dlr-btn--primary" disabled={isSubmittingCredit}>{isSubmittingCredit ? 'Sending…' : 'Send request'}</button>
                    </>}
                >
                    <dl className="dlr-facts">
                        <div><dt>Current limit</dt><dd>{formatPrice(creditLimit)}</dd></div>
                        <div><dt>Tier</dt><dd>{tier.name} · {tier.discount}% discount</dd></div>
                    </dl>
                    <section className="dlr-drawer-section">
                        <label className="dlr-field dlr-field--plain">
                            <span>New credit limit (₹)</span>
                            <input type="number" inputMode="numeric" min="1" placeholder="Total limit you need" value={creditAmount} onChange={e => setCreditAmount(e.target.value)} required />
                        </label>
                        {nextTier && <p className="dlr-hint">{nextTier.name} starts at {formatLakh(nextTier.min)}.</p>}
                        <label className="dlr-field dlr-field--plain">
                            <span>Reason (optional)</span>
                            <textarea rows={3} placeholder="For example, expected monthly order volume" value={creditNotes} onChange={e => setCreditNotes(e.target.value)} />
                        </label>
                    </section>
                    {creditRequests.length > 0 && (
                        <section className="dlr-drawer-section">
                            <div className="dlr-drawer-section-head"><h3>Previous requests</h3></div>
                            <ul className="dlr-history">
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
                <div className="dlr-overlay dlr-overlay--center" onMouseDown={event => { if (event.target === event.currentTarget && !isConverting) setConfirmQuote(null); }}>
                    <section className="dlr-dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlr-confirm-title" aria-describedby="dlr-confirm-text">
                        <h2 id="dlr-confirm-title">Convert to an order?</h2>
                        <p id="dlr-confirm-text">Quote <strong>{quoteNumber(confirmQuote)}</strong> will become a firm order at the quoted prices.</p>
                        <div className="dlr-dialog-actions">
                            <button type="button" className="dlr-btn dlr-btn--ghost" onClick={() => setConfirmQuote(null)} disabled={isConverting}>Cancel</button>
                            <button type="button" className="dlr-btn dlr-btn--primary" onClick={executeConversion} disabled={isConverting} autoFocus>{isConverting ? 'Converting…' : 'Convert to order'}</button>
                        </div>
                    </section>
                </div>
            )}

            {toast && (
                <div className={`dlr-toast dlr-toast--${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
                    {toast.type === 'success' ? <Check aria-hidden="true" /> : <AlertCircle aria-hidden="true" />}
                    <span>{toast.message}</span>
                    <button type="button" className="dlr-toast-close" onClick={() => setToast(null)} aria-label="Dismiss"><X aria-hidden="true" /></button>
                </div>
            )}
        </div>
    );
};

export default DealerDashboard;
