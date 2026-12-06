import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { AlertCircle, Check, LogOut, Menu, X, type LucideIcon } from 'lucide-react';
import { editorialImage } from '../../data/storefront';
import './Portal.css';

/* ---------- Helpers shared by the signed-in portals ---------- */

export function formatDate(value?: string) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function initialsOf(name?: string, fallback = 'H') {
    const letters = (name || '').trim().split(/\s+/).filter(Boolean).slice(0, 3).map(word => word[0].toUpperCase()).join('');
    return letters || fallback;
}

// List endpoints return either an array or a paginated { data: [] } object
export function toList(data: unknown): any[] {
    if (Array.isArray(data)) return data;
    const nested = (data as { data?: unknown } | null)?.data;
    return Array.isArray(nested) ? nested : [];
}

export function Status({ value }: { value?: string }) {
    const status = (value || 'PENDING').toUpperCase();
    const tone =
        ['APPROVED', 'CONFIRMED', 'DELIVERED', 'PAID', 'SUCCESS'].includes(status) ? 'good'
            : ['REJECTED', 'CANCELLED', 'FAILED', 'EXPIRED'].includes(status) ? 'bad'
                : ['QUOTED', 'INVOICED', 'SHIPPED', 'CONVERTED'].includes(status) ? 'info'
                    : ['REFUNDED'].includes(status) ? 'neutral' : 'wait';
    const label = status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ');
    return <span className={`pt-status pt-status--${tone}`}>{label}</span>;
}

/* ---------- Layout: sidebar, top bar and content area ---------- */

export interface PortalNavItem<T extends string> {
    id: T;
    label: string;
    icon: LucideIcon;
    count?: number;
}

export function PortalShell<T extends string>({ variant, label, company, userName, nav, active, onNavigate, onSignOut, onAvatarClick, children }: {
    variant: 'dealer' | 'business';
    /** Shown under the logo and as the first breadcrumb, e.g. "Dealer portal" */
    label: string;
    company?: string | null;
    userName?: string;
    nav: PortalNavItem<T>[];
    active: T;
    onNavigate: (id: T) => void;
    onSignOut: () => void;
    onAvatarClick?: () => void;
    children: ReactNode;
}) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const initials = initialsOf(userName);
    const current = nav.find(item => item.id === active)?.label ?? nav[0]?.label;

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setSidebarOpen(false); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    const goTo = (id: T) => {
        setSidebarOpen(false);
        onNavigate(id);
        window.scrollTo(0, 0);
    };

    return (
        <div className={`portal portal--${variant}`}>
            <div className={`pt-scrim ${sidebarOpen ? 'is-open' : ''}`} onClick={() => setSidebarOpen(false)} aria-hidden="true" />

            <aside className={`pt-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label={label}>
                <div className="pt-brand">
                    <img src={editorialImage('homelia-wordmark-light')} width="480" height="210" alt="Homelia" />
                    <span>{label}</span>
                </div>
                {company && <p className="pt-company">{company}</p>}
                <nav className="pt-nav" aria-label={`${label} sections`}>
                    <ul>
                        {nav.map(({ id, label: itemLabel, icon: Icon, count }) => (
                            <li key={id}>
                                <button type="button" className={`pt-nav-item ${active === id ? 'is-active' : ''}`} aria-current={active === id ? 'page' : undefined} onClick={() => goTo(id)}>
                                    <Icon aria-hidden="true" /> {itemLabel}
                                    {!!count && count > 0 && <span className="pt-nav-count" aria-label={`${count} pending`}>{count}</span>}
                                </button>
                            </li>
                        ))}
                    </ul>
                </nav>
                <div className="pt-sidebar-foot">
                    <div className="pt-user">
                        <span className="pt-avatar" aria-hidden="true">{initials}</span>
                        <strong>{userName || 'Your account'}</strong>
                    </div>
                    <button type="button" className="pt-nav-item" onClick={onSignOut}><LogOut aria-hidden="true" /> Sign out</button>
                </div>
            </aside>

            <div className="pt-main">
                <header className="pt-topbar">
                    <button type="button" className="pt-menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open menu" aria-expanded={sidebarOpen}><Menu aria-hidden="true" /></button>
                    <nav className="pt-crumb" aria-label="Breadcrumb">
                        <span>{label}</span>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">{current}</span>
                    </nav>
                    {onAvatarClick && <button type="button" className="pt-avatar pt-avatar--button" onClick={() => { setSidebarOpen(false); onAvatarClick(); }} aria-label="Account settings">{initials}</button>}
                </header>
                <main className="pt-content">{children}</main>
            </div>
        </div>
    );
}

// Counted so a dialog stacked on a drawer can't leave the page locked when both close together
let scrollLocks = 0;
function useScrollLock() {
    useEffect(() => {
        if (scrollLocks++ === 0) document.body.style.overflow = 'hidden';
        return () => { if (--scrollLocks === 0) document.body.style.overflow = ''; };
    }, []);
}

/* ---------- Side panel used for forms and detail views ---------- */

export function Drawer({ id, title, onClose, children, footer, onSubmit }: {
    id: string;
    title: string;
    onClose: () => void;
    children: ReactNode;
    footer: ReactNode;
    onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
}) {
    const closeRef = useRef<HTMLButtonElement>(null);
    useEffect(() => { closeRef.current?.focus(); }, []);
    useScrollLock();

    const content = (
        <>
            <div className="pt-drawer-body">{children}</div>
            <footer className="pt-drawer-foot">{footer}</footer>
        </>
    );
    return (
        <div className="pt-overlay" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
            <section className="pt-drawer" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`}>
                <header className="pt-drawer-head">
                    <h2 id={`${id}-title`}>{title}</h2>
                    <button ref={closeRef} type="button" className="pt-icon-btn" onClick={onClose} aria-label="Close"><X aria-hidden="true" /></button>
                </header>
                {onSubmit
                    ? <form className="pt-drawer-frame" onSubmit={onSubmit}>{content}</form>
                    : <div className="pt-drawer-frame">{content}</div>}
            </section>
        </div>
    );
}


/* ---------- Quote to order: confirm and collect the delivery address ---------- */

export type DeliveryAddress = { name: string; phone: string; street: string; city: string; state: string; pincode: string };

const ADDRESS_FIELDS: { key: keyof DeliveryAddress; label: string; autoComplete: string; type?: string; pattern?: string; inputMode?: 'numeric' | 'tel' }[] = [
    { key: 'name', label: 'Recipient name', autoComplete: 'name' },
    { key: 'phone', label: 'Phone', autoComplete: 'tel', type: 'tel', inputMode: 'tel' },
    { key: 'street', label: 'Address', autoComplete: 'street-address' },
    { key: 'city', label: 'City', autoComplete: 'address-level2' },
    { key: 'state', label: 'State', autoComplete: 'address-level1' },
    { key: 'pincode', label: 'PIN code', autoComplete: 'postal-code', pattern: '[0-9]{6}', inputMode: 'numeric' },
];

/** Start from whatever address the profile holds, in any of the stored shapes */
export function initialDeliveryAddress(saved: unknown, fallbackName = '', fallbackPhone = ''): DeliveryAddress {
    const a = (saved && typeof saved === 'object' ? saved : {}) as Record<string, unknown>;
    const text = (...values: unknown[]) => String(values.find(value => typeof value === 'string' && value.trim()) ?? '');
    return {
        name: text(a.name, fallbackName),
        phone: text(a.phone, fallbackPhone),
        street: text(a.street, a.line1, a.address1, a.address),
        city: text(a.city),
        state: text(a.state),
        pincode: text(a.pincode, a.zip, a.postalCode),
    };
}

export function ConvertQuoteDialog({ quoteNumber, initial, busy, error, onCancel, onConfirm }: {
    quoteNumber: string;
    initial: DeliveryAddress;
    busy: boolean;
    error?: string | null;
    onCancel: () => void;
    onConfirm: (address: DeliveryAddress) => void;
}) {
    useScrollLock();
    const [address, setAddress] = useState(initial);
    const submit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!busy) onConfirm({ ...address, pincode: address.pincode.trim(), phone: address.phone.trim() });
    };
    return (
        <div className="pt-overlay pt-overlay--center" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onCancel(); }}>
            <section className="pt-dialog pt-dialog--form" role="dialog" aria-modal="true" aria-labelledby="pt-convert-title" aria-describedby="pt-convert-text">
                <h2 id="pt-convert-title">Convert to an order?</h2>
                <p id="pt-convert-text">Quote <strong>{quoteNumber}</strong> will become a firm order at the quoted prices. Where should we deliver it?</p>
                <form onSubmit={submit} aria-busy={busy}>
                    {ADDRESS_FIELDS.map(({ key, label, ...input }, index) => (
                        <label key={key} className="pt-field pt-field--plain">
                            <span>{label}</span>
                            <input
                                {...input}
                                name={key}
                                value={address[key]}
                                onChange={event => setAddress(current => ({ ...current, [key]: event.target.value }))}
                                required
                                maxLength={key === 'street' ? 300 : 100}
                                autoFocus={index === 0}
                                title={key === 'pincode' ? 'Enter a 6-digit PIN code' : undefined}
                            />
                        </label>
                    ))}
                    {error && <p className="pt-dialog-error" role="alert"><AlertCircle aria-hidden="true" /> {error}</p>}
                    <div className="pt-dialog-actions">
                        <button type="button" className="pt-btn pt-btn--ghost" onClick={onCancel} disabled={busy}>Cancel</button>
                        <button type="submit" className="pt-btn pt-btn--primary" disabled={busy}>{busy ? 'Converting…' : 'Convert to order'}</button>
                    </div>
                </form>
            </section>
        </div>
    );
}

/* ---------- Toast ---------- */

export type ToastMessage = { message: string; type: 'success' | 'error' } | null;

export function useToast() {
    const [toast, setToast] = useState<ToastMessage>(null);
    useEffect(() => {
        if (!toast) return;
        const timer = window.setTimeout(() => setToast(null), 5000);
        return () => window.clearTimeout(timer);
    }, [toast]);
    const notify = (message: string, type: 'success' | 'error' = 'success') => setToast({ message, type });
    return { toast, notify, dismiss: () => setToast(null) };
}

export function Toast({ toast, onDismiss }: { toast: ToastMessage; onDismiss: () => void }) {
    if (!toast) return null;
    return (
        <div className={`pt-toast pt-toast--${toast.type}`} role={toast.type === 'error' ? 'alert' : 'status'}>
            {toast.type === 'success' ? <Check aria-hidden="true" /> : <AlertCircle aria-hidden="true" />}
            <span>{toast.message}</span>
            <button type="button" className="pt-toast-close" onClick={onDismiss} aria-label="Dismiss"><X aria-hidden="true" /></button>
        </div>
    );
}
