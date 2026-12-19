import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Download, FileText, Heart, Package, Plus, Settings, type LucideIcon } from 'lucide-react';
import { authApi, invoicesApi, ordersApi, quotesApi } from '../api';
import { ProductImage } from '../components/ProductCard';
import { ConvertQuoteDialog, Drawer, PortalShell, initialDeliveryAddress, type DeliveryAddress, Status, Toast, formatDate, toList, useToast, type PortalNavItem } from '../components/portal/PortalShell';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useSaved } from '../context/SavedContext';
import { finishOptions, formatPrice, type Product } from '../data/products';
import { isGattaniBrand } from '../data/storefront';
import { formatAddress, invoiceDocument, openPrintable } from '../data/invoice';
import './Dashboard.css';

type Tab = 'orders' | 'quotes' | 'invoices' | 'saved' | 'profile';
type Panel = { kind: 'order'; order: any } | { kind: 'quote'; quote: any } | null;

const NAV: PortalNavItem<Tab>[] = [
    { id: 'orders', label: 'My orders', icon: Package },
    { id: 'quotes', label: 'My quotes', icon: FileText },
    { id: 'invoices', label: 'Invoices', icon: Download },
    { id: 'saved', label: 'Saved items', icon: Heart },
    { id: 'profile', label: 'Profile & settings', icon: Settings },
];

const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'INVOICED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'];

const money = (value: unknown) => formatPrice(Number(value || 0));
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const statusLabel = (status: string) => status.charAt(0) + status.slice(1).toLowerCase();
const finishLabel = (finish: Product['finish']) => finishOptions.find(option => option.value === finish)?.label ?? finish;

function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
    return (
        <section className="biz-empty" role="alert">
            <span className="biz-empty-icon"><AlertCircle aria-hidden="true" /></span>
            <div>
                <h2>Couldn’t load {what}</h2>
                <p>Check your connection and try again.</p>
                <button type="button" className="biz-link biz-link--lg" onClick={onRetry}>Try again <ArrowRight aria-hidden="true" /></button>
            </div>
        </section>
    );
}

function EmptyState({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action: ReactNode }) {
    return (
        <section className="biz-empty">
            <span className="biz-empty-icon"><Icon aria-hidden="true" /></span>
            <div>
                <h2>{title}</h2>
                <p>{text}</p>
                {action}
            </div>
        </section>
    );
}

const Dashboard = () => {
    const navigate = useNavigate();
    const { user, logout, refreshUser } = useAuth();
    const { addToCart, clearCart } = useCart();
    const { saved, toggleSaved } = useSaved();
    const { toast, notify, dismiss } = useToast();

    const [activeTab, setActiveTab] = useState<Tab>('orders');
    const [panel, setPanel] = useState<Panel>(null);
    const [confirmQuote, setConfirmQuote] = useState<any>(null);
    const [convertError, setConvertError] = useState<string | null>(null);
    const [isConverting, setIsConverting] = useState(false);

    const [orders, setOrders] = useState<any[]>([]);
    const [quotes, setQuotes] = useState<any[]>([]);
    const [invoices, setInvoices] = useState<any[]>([]);
    const [loading, setLoading] = useState({ orders: true, quotes: true, invoices: true });
    const [loadError, setLoadError] = useState<Record<'orders' | 'quotes' | 'invoices', boolean>>({ orders: false, quotes: false, invoices: false });
    const [statusFilter, setStatusFilter] = useState('');

    // Full order records (items with product ids, tax, invoices) are loaded on demand
    const [orderDetails, setOrderDetails] = useState<Record<string, any>>({});
    const [reordering, setReordering] = useState<string | null>(null);

    const [profile, setProfile] = useState({ name: '', phone: '', companyName: '', gstNumber: '' });
    const [isSavingProfile, setIsSavingProfile] = useState(false);

    const isBusiness = user?.role === 'B2B_CUSTOMER';
    const label = isBusiness ? 'Business account' : 'Personal account';

    const load = async (key: 'orders' | 'quotes' | 'invoices', request: () => Promise<{ success: boolean; data?: unknown }>, set: (rows: any[]) => void) => {
        setLoading(current => ({ ...current, [key]: true }));
        setLoadError(current => ({ ...current, [key]: false }));
        try {
            const response = await request();
            if (response.success) set(toList(response.data));
        } catch {
            // Shown as a retry message rather than an empty list
            setLoadError(current => ({ ...current, [key]: true }));
        } finally {
            setLoading(current => ({ ...current, [key]: false }));
        }
    };
    const fetchOrders = () => load('orders', () => ordersApi.list({ limit: 50 }), setOrders);
    const fetchQuotes = () => load('quotes', () => quotesApi.list({ limit: 50 }), setQuotes);
    const fetchInvoices = () => load('invoices', () => invoicesApi.list({ limit: 50 }), setInvoices);

    useEffect(() => {
        fetchOrders();
        fetchQuotes();
        fetchInvoices();
    }, []);

    useEffect(() => {
        if (user) setProfile({ name: user.name || '', phone: user.phone || '', companyName: user.companyName || '', gstNumber: user.gstNumber || '' });
    }, [user]);

    // Escape closes the top-most layer first
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            if (confirmQuote) { if (!isConverting) setConfirmQuote(null); }
            else setPanel(null);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [confirmQuote, isConverting]);

    const filteredOrders = useMemo(() => statusFilter ? orders.filter(o => o.status === statusFilter) : orders, [orders, statusFilter]);

    const goTo = (tab: Tab) => {
        setActiveTab(tab);
        window.scrollTo(0, 0);
    };

    const orderDetail = async (id: string) => {
        if (orderDetails[id]) return orderDetails[id];
        const response = await ordersApi.getById(id);
        if (!response.success || !response.data) throw new Error(response.message || 'Could not load this order.');
        setOrderDetails(current => ({ ...current, [id]: response.data }));
        return response.data as any;
    };

    const openOrder = (order: any) => {
        setPanel({ kind: 'order', order });
        orderDetail(order.id).catch(error => {
            console.error('Error loading order:', error);
            notify('Could not load the order details. Please try again.', 'error');
        });
    };

    const reorder = async (order: any) => {
        setReordering(order.id);
        try {
            const detail = await orderDetail(order.id);
            const items = (detail.items || []).filter((item: any) => item.product?.id || item.productId);
            if (!items.length) throw new Error('This order has no products to reorder.');
            if (items.some((item: any) => !isGattaniBrand(item.product?.brand))) {
                throw new Error('Some finishes from this order are no longer available to reorder. Contact us for Gattani alternatives.');
            }
            items.forEach((item: any) => addToCart({
                productId: item.product?.id || item.productId,
                name: item.product?.name || 'Laminate',
                sku: item.product?.productCode || '',
                price: Number(item.unitPrice || 0),
                color: item.product?.colors?.[0] || '#d8c3a5',
                image: item.product?.images?.[0],
                moq: item.product?.moq,
                quantity: Number(item.quantity || 1),
            }));
            navigate('/cart');
        } catch (error) {
            console.error('Error reordering:', error);
            notify(error instanceof Error ? error.message : 'Could not add this order to your cart.', 'error');
        } finally {
            setReordering(null);
        }
    };

    const downloadInvoice = async (invoiceId: string) => {
        try {
            await openPrintable(async () => {
                const response = await invoicesApi.getById(invoiceId);
                if (!response.success || !response.data) throw new Error(response.message || 'Could not load this invoice.');
                return invoiceDocument(response.data);
            });
        } catch (error) {
            notify(error instanceof Error && error.message.startsWith('Allow pop-ups') ? error.message : 'Could not load this invoice. Please try again.', 'error');
        }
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

    const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setIsSavingProfile(true);
        try {
            const response = await authApi.updateProfile(profile);
            if (response.success) {
                refreshUser();
                notify('Changes saved.');
            } else {
                notify(response.message || 'Could not save your changes. Please try again.', 'error');
            }
        } catch (error) {
            console.error('Error saving profile:', error);
            notify('Could not save your changes. Please try again.', 'error');
        } finally {
            setIsSavingProfile(false);
        }
    };

    const handleSignOut = async () => {
        try {
            await logout();
            clearCart();
        } catch (error) {
            console.error('Logout error:', error);
        }
        navigate('/');
    };

    const orderNumber = (o: any) => o.orderNumber || String(o.id).slice(-8);
    const quoteNumber = (q: any) => q.quoteNumber || String(q.id).slice(-8);
    const quoteProduct = (q: any) => `${q.items?.[0]?.product?.name || 'Custom request'}${q.items?.length > 1 ? ` +${q.items.length - 1} more` : ''}`;
    const quoteQty = (q: any) => (q.items || []).reduce((sum: number, item: any) => sum + Number(item.quotedQty || item.requestedQty || 0), 0);
    const loadingText = <p className="pt-list-empty" role="status">Loading…</p>;

    const detail = panel?.kind === 'order' ? orderDetails[panel.order.id] : null;

    return (
        <>
            <PortalShell variant="business" label={label} company={user?.companyName} userName={user?.name} nav={NAV} active={activeTab} onNavigate={setActiveTab} onSignOut={handleSignOut}>
                {activeTab === 'orders' && (
                    <>
                        <div className="pt-page-head">
                            <h1>My orders</h1>
                            <Link to="/catalog" className="pt-btn pt-btn--primary"><Plus aria-hidden="true" /> Place new order</Link>
                        </div>
                        {loading.orders ? loadingText : loadError.orders ? <LoadError what="your orders" onRetry={fetchOrders} /> : orders.length === 0 ? (
                            <EmptyState icon={Package} title="No orders yet" text="Orders you place with your business account will appear here." action={<Link to="/catalog" className="biz-link biz-link--lg">Browse laminates <ArrowRight aria-hidden="true" /></Link>} />
                        ) : (
                            <>
                                <div className="biz-toolbar">
                                    <p aria-live="polite">{statusFilter ? `${filteredOrders.length} of ${plural(orders.length, 'order')}` : plural(orders.length, 'order')}</p>
                                    <label className="pt-field biz-filter">
                                        <span className="pt-sr-only">Filter by status</span>
                                        <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
                                            <option value="">All statuses</option>
                                            {ORDER_STATUSES.map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}
                                        </select>
                                    </label>
                                </div>
                                <div className="pt-table-wrap biz-table-wrap">
                                    <table className="pt-table biz-table">
                                        <thead>
                                            <tr><th scope="col">Order</th><th scope="col">Placed</th><th scope="col" className="biz-num">Items</th><th scope="col" className="biz-num">Amount</th><th scope="col">Status</th><th scope="col">Actions</th></tr>
                                        </thead>
                                        <tbody>
                                            {filteredOrders.map(order => (
                                                <tr key={order.id}>
                                                    <td data-label="Order">{orderNumber(order)}</td>
                                                    <td data-label="Placed">{formatDate(order.createdAt)}</td>
                                                    <td className="biz-num" data-label="Items">{order.items?.length || 0}</td>
                                                    <td className="biz-num" data-label="Amount">{money(order.totalAmount)}</td>
                                                    <td data-label="Status"><Status value={order.status} /></td>
                                                    <td className="biz-row-actions">
                                                        <span className="biz-actions">
                                                            <button type="button" className="biz-link" onClick={() => openOrder(order)} aria-label={`View details for ${orderNumber(order)}`}>View details</button>
                                                            <span aria-hidden="true">·</span>
                                                            <button type="button" className="biz-link" onClick={() => reorder(order)} disabled={reordering === order.id} aria-label={`Reorder ${orderNumber(order)}`}>{reordering === order.id ? 'Adding…' : 'Reorder'}</button>
                                                        </span>
                                                    </td>
                                                </tr>
                                            ))}
                                            {filteredOrders.length === 0 && <tr><td colSpan={6} className="biz-no-match">No {statusLabel(statusFilter).toLowerCase()} orders.</td></tr>}
                                        </tbody>
                                    </table>
                                </div>
                            </>
                        )}
                    </>
                )}

                {activeTab === 'quotes' && (
                    <>
                        <div className="pt-page-head">
                            <h1>My quotes</h1>
                            <Link to="/request-quote" className="pt-btn pt-btn--primary"><Plus aria-hidden="true" /> Request new quote</Link>
                        </div>
                        {loading.quotes ? loadingText : loadError.quotes ? <LoadError what="your quotes" onRetry={fetchQuotes} /> : quotes.length === 0 ? (
                            <EmptyState icon={FileText} title="No quotes yet" text="Request pricing for the laminates and quantities your project needs." action={<Link to="/request-quote" className="biz-link biz-link--lg">Request a quote <ArrowRight aria-hidden="true" /></Link>} />
                        ) : (
                            <div className="pt-table-wrap biz-table-wrap">
                                <table className="pt-table biz-table">
                                    <thead>
                                        <tr><th scope="col">Quote</th><th scope="col">Requested</th><th scope="col">Product</th><th scope="col">Quantity</th><th scope="col">Status</th><th scope="col">Action</th></tr>
                                    </thead>
                                    <tbody>
                                        {quotes.map(quote => (
                                            <tr key={quote.id}>
                                                <td data-label="Quote">{quoteNumber(quote)}</td>
                                                <td data-label="Requested">{formatDate(quote.createdAt)}</td>
                                                <td className="pt-cell-clip" data-label="Product">{quoteProduct(quote)}</td>
                                                <td data-label="Quantity">{quoteQty(quote)} sheets</td>
                                                <td data-label="Status"><Status value={quote.status} /></td>
                                                <td className="biz-row-actions"><button type="button" className="biz-link" onClick={() => setPanel({ kind: 'quote', quote })} aria-label={`View quote ${quoteNumber(quote)}`}>View quote <ArrowRight aria-hidden="true" /></button></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </>
                )}

                {activeTab === 'invoices' && (
                    <>
                        <div className="pt-page-head"><h1>Invoices</h1></div>
                        {loading.invoices ? loadingText : loadError.invoices ? <LoadError what="your invoices" onRetry={fetchInvoices} /> : invoices.length === 0 ? (
                            <EmptyState icon={FileText} title="No invoices yet" text="Invoices issued for your business orders will appear here." action={<button type="button" className="biz-link biz-link--lg" onClick={() => goTo('orders')}>View my orders <ArrowRight aria-hidden="true" /></button>} />
                        ) : (
                            <div className="pt-table-wrap biz-table-wrap">
                                <table className="pt-table biz-table">
                                    <thead>
                                        <tr><th scope="col">Invoice</th><th scope="col">Order</th><th scope="col">Issued</th><th scope="col" className="biz-num">Amount</th><th scope="col">Action</th></tr>
                                    </thead>
                                    <tbody>
                                        {invoices.map(invoice => (
                                            <tr key={invoice.id}>
                                                <td data-label="Invoice">{invoice.invoiceNumber}</td>
                                                <td data-label="Order">{invoice.order?.orderNumber || '—'}</td>
                                                <td data-label="Issued">{formatDate(invoice.issuedAt)}</td>
                                                <td className="biz-num" data-label="Amount">{money(invoice.totalAmount)}</td>
                                                <td className="biz-row-actions"><button type="button" className="biz-link" onClick={() => downloadInvoice(invoice.id)} aria-label={`Download invoice ${invoice.invoiceNumber}`}><Download aria-hidden="true" /> Download</button></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </>
                )}

                {activeTab === 'saved' && (
                    <>
                        <div className="pt-page-head"><h1>Saved items</h1></div>
                        {saved.length === 0 ? (
                            <EmptyState icon={Heart} title="No saved laminates yet" text="Tap the heart on any laminate to keep it here for later." action={<Link to="/catalog" className="biz-link biz-link--lg">Browse laminates <ArrowRight aria-hidden="true" /></Link>} />
                        ) : (
                            <>
                                <p className="biz-count">{plural(saved.length, 'saved laminate')}</p>
                                <ul className="biz-saved-grid">
                                    {saved.map(product => (
                                        <li key={product.id} className="biz-saved-card">
                                            <Link to={`/product/${product.id}`} className="biz-saved-image" style={{ backgroundColor: product.colors[0] }} tabIndex={-1} aria-hidden="true"><ProductImage product={product} /></Link>
                                            <button type="button" className="biz-saved-heart" onClick={() => { toggleSaved(product); notify(`Removed ${product.name} from saved items.`); }} aria-label={`Remove ${product.name} from saved items`}><Heart fill="currentColor" aria-hidden="true" /></button>
                                            <div className="biz-saved-copy">
                                                <h2><Link to={`/product/${product.id}`}>{product.name}</Link></h2>
                                                <p>{[product.texture, finishLabel(product.finish)].filter(Boolean).join(' • ')}</p>
                                                <strong>{product.price !== null ? `${formatPrice(product.price)} / sheet` : 'Price on request'}</strong>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </>
                        )}
                    </>
                )}

                {activeTab === 'profile' && (
                    <>
                        <div className="pt-page-head"><h1>Profile &amp; settings</h1></div>
                        <form className="pt-settings" onSubmit={handleSaveProfile}>
                            <div className="pt-settings-grid">
                                <fieldset className="pt-card pt-fieldset">
                                    <legend>Personal information</legend>
                                    <label className="pt-field pt-field--plain">
                                        <span>Full name</span>
                                        <input name="name" autoComplete="name" value={profile.name} onChange={e => setProfile({ ...profile, name: e.target.value })} required minLength={2} />
                                    </label>
                                    <label className="pt-field pt-field--plain">
                                        <span>Email</span>
                                        <input type="email" value={user?.email || ''} readOnly aria-describedby="biz-email-note" />
                                        <small id="biz-email-note" className="biz-field-note">Your sign-in email can’t be changed here.</small>
                                    </label>
                                    <label className="pt-field pt-field--plain">
                                        <span>Phone</span>
                                        <input type="tel" name="phone" autoComplete="tel" value={profile.phone} onChange={e => setProfile({ ...profile, phone: e.target.value })} />
                                    </label>
                                </fieldset>
                                <fieldset className="pt-card pt-fieldset">
                                    <legend>Business details</legend>
                                    <label className="pt-field pt-field--plain">
                                        <span>Company name</span>
                                        <input name="companyName" autoComplete="organization" value={profile.companyName} onChange={e => setProfile({ ...profile, companyName: e.target.value })} />
                                    </label>
                                    <label className="pt-field pt-field--plain">
                                        <span>GSTIN</span>
                                        <input name="gstNumber" autoComplete="off" spellCheck={false} value={profile.gstNumber} onChange={e => setProfile({ ...profile, gstNumber: e.target.value.toUpperCase() })} />
                                    </label>
                                </fieldset>
                            </div>
                            <div className="pt-settings-foot biz-save">
                                <button type="submit" className="pt-btn pt-btn--primary pt-btn--wide" disabled={isSavingProfile}>{isSavingProfile ? 'Saving…' : 'Save changes'}</button>
                            </div>
                        </form>
                    </>
                )}

                {panel?.kind === 'order' && (
                    <Drawer
                        id="biz-order"
                        title={`Order ${orderNumber(panel.order)}`}
                        onClose={() => setPanel(null)}
                        footer={<>
                            <button type="button" className="pt-btn pt-btn--ghost" onClick={() => setPanel(null)}>Close</button>
                            {detail?.invoices?.[0] && <button type="button" className="pt-btn pt-btn--ghost" onClick={() => downloadInvoice(detail.invoices[0].id)}><Download aria-hidden="true" /> Invoice</button>}
                            <button type="button" className="pt-btn pt-btn--primary" onClick={() => reorder(panel.order)} disabled={reordering === panel.order.id}>{reordering === panel.order.id ? 'Adding…' : 'Reorder'}</button>
                        </>}
                    >
                        <dl className="pt-facts pt-facts--three">
                            <div><dt>Status</dt><dd><Status value={panel.order.status} /></dd></div>
                            <div><dt>Payment</dt><dd>{detail ? <Status value={detail.paymentStatus} /> : '—'}</dd></div>
                            <div><dt>Placed</dt><dd>{formatDate(panel.order.createdAt)}</dd></div>
                        </dl>
                        {!detail ? <p className="pt-list-empty" role="status">Loading order details…</p> : (
                            <>
                                <section className="pt-drawer-section">
                                    <div className="pt-drawer-section-head"><h3>Items</h3></div>
                                    <div className="pt-table-wrap pt-table-wrap--boxed">
                                        <table className="pt-table pt-table--compact">
                                            <thead><tr><th scope="col">Product</th><th scope="col">Quantity</th><th scope="col">Unit price</th><th scope="col">Total</th></tr></thead>
                                            <tbody>
                                                {(detail.items || []).map((item: any) => (
                                                    <tr key={item.id}>
                                                        <td>{item.product?.name || 'Product'}{item.product?.productCode && <small className="pt-sku">{item.product.productCode}</small>}</td>
                                                        <td>{item.quantity} sheets</td>
                                                        <td>{money(item.unitPrice)}</td>
                                                        <td>{money(item.totalPrice)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </section>
                                <section className="pt-drawer-section">
                                    <div className="pt-drawer-section-head"><h3>Summary</h3></div>
                                    <dl className="pt-totals">
                                        <div><dt>Subtotal</dt><dd>{money(detail.subtotal)}</dd></div>
                                        {Number(detail.freightCharges) > 0 && <div><dt>Freight</dt><dd>{money(detail.freightCharges)}</dd></div>}
                                        {Number(detail.discount) > 0 && <div><dt>Discount</dt><dd>−{money(detail.discount)}</dd></div>}
                                        <div><dt>GST</dt><dd>{money(detail.totalTax)}</dd></div>
                                        <div className="pt-totals-grand"><dt>Total</dt><dd>{money(detail.totalAmount)}</dd></div>
                                    </dl>
                                </section>
                                {formatAddress(detail.shippingAddress) && (
                                    <section className="pt-drawer-section">
                                        <div className="pt-drawer-section-head"><h3>Delivery address</h3></div>
                                        <p className="pt-note">{formatAddress(detail.shippingAddress)}</p>
                                    </section>
                                )}
                                {detail.shipments?.[0]?.trackingNumber && (
                                    <section className="pt-drawer-section">
                                        <div className="pt-drawer-section-head"><h3>Tracking</h3></div>
                                        <p className="pt-note">
                                            {[detail.shipments[0].carrier, detail.shipments[0].trackingNumber].filter(Boolean).join(' · ')}
                                            {String(detail.shipments[0].trackingUrl || '').startsWith('https://') && <><br /><a href={detail.shipments[0].trackingUrl} target="_blank" rel="noopener noreferrer">Track this delivery</a></>}
                                        </p>
                                    </section>
                                )}
                            </>
                        )}
                    </Drawer>
                )}

                {panel?.kind === 'quote' && (
                    <Drawer
                        id="biz-quote"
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
                            <div><dt>{panel.quote.validUntil ? 'Valid until' : 'Estimate'}</dt><dd>{panel.quote.validUntil ? formatDate(panel.quote.validUntil) : panel.quote.totalAmount ? money(panel.quote.totalAmount) : 'Awaiting price'}</dd></div>
                        </dl>
                        <section className="pt-drawer-section">
                            <div className="pt-drawer-section-head"><h3>Items</h3></div>
                            <div className="pt-table-wrap pt-table-wrap--boxed">
                                <table className="pt-table pt-table--compact">
                                    <thead><tr><th scope="col">Product</th><th scope="col">Quantity</th><th scope="col">Price</th><th scope="col">Total</th></tr></thead>
                                    <tbody>
                                        {(panel.quote.items || []).map((item: any) => {
                                            const qty = Number(item.quotedQty || item.requestedQty || 0);
                                            return (
                                                <tr key={item.id}>
                                                    <td>{item.product?.name || 'Custom product'}{item.product?.productCode && <small className="pt-sku">{item.product.productCode}</small>}</td>
                                                    <td>{qty} sheets</td>
                                                    <td>{item.quotedPrice ? money(item.quotedPrice) : 'Pending'}</td>
                                                    <td>{item.quotedPrice ? money(Number(item.quotedPrice) * qty) : 'Pending'}</td>
                                                </tr>
                                            );
                                        })}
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

                {confirmQuote && (
                    <ConvertQuoteDialog quoteNumber={quoteNumber(confirmQuote)} initial={initialDeliveryAddress(user?.shippingAddress, user?.companyName || user?.name, user?.phone)} busy={isConverting} error={convertError} onCancel={() => { setConfirmQuote(null); setConvertError(null); }} onConfirm={executeConversion} />
                )}

                <Toast toast={toast} onDismiss={dismiss} />
            </PortalShell>
        </>
    );
};

export default Dashboard;
