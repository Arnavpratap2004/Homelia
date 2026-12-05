import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    AlertCircle, ArrowRight, ArrowUpRight, Ban, BarChart3, Bell, Check, CheckCheck, CheckCircle, ChevronDown, CircleCheck,
    Download, EllipsisVertical, Eye, FileText, IndianRupee, LayoutDashboard, Loader2, Lock, LogOut, Menu, Package,
    Plus, RefreshCw, Search, Settings, ShoppingCart, Trash2, UserCheck, UserPlus, Users, X,
} from 'lucide-react';

import { useAuth } from '../../context/AuthContext';
import { ordersApi, quotesApi, authApi, usersApi, adminApi, notificationsApi, creditApi } from '../../api';
import { formatPrice } from '../../data/products';
import { editorialImage } from '../../data/storefront';
import ManualInvoiceModal from '../../components/admin/ManualInvoiceModal';
import './AdminDashboard.css';

interface Order {
    id: string;
    orderNumber: string;
    user?: { name: string; companyName?: string };
    totalAmount: number;
    status: string;
    createdAt: string;
    items?: Array<{ product?: { name: string }; quantity: number; unitPrice: number }>;
    shippingAddress?: { street?: string; city?: string; state?: string; pincode?: string };
}

interface Quote {
    id: string;
    quoteNumber: string;
    user?: { name: string; companyName?: string };
    status: string;
    createdAt: string;
    notes?: string;
    totalAmount?: number;
    items?: Array<{ product?: { name: string }; requestedQty: number; quotedPrice?: number }>;
}

interface Notification {
    id: string;
    type: string;
    title: string;
    message: string;
    isRead: boolean;
    createdAt: string;
    data?: Record<string, unknown> | null;
}

const AdminDashboard = () => {
    const { user, logout, refreshUser } = useAuth();
    const [activeTab, setActiveTab] = useState('overview');
    const [orders, setOrders] = useState<Order[]>([]);
    const [quotes, setQuotes] = useState<Quote[]>([]);
    const [isLoadingOrders, setIsLoadingOrders] = useState(false);
    const [isLoadingQuotes, setIsLoadingQuotes] = useState(false);
    const [isLoadingApprovals, setIsLoadingApprovals] = useState(false);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [showInvoiceModal, setShowInvoiceModal] = useState(false);
    const [approvalsList, setApprovalsList] = useState<any[]>([]);
    const [dashboardStats, setDashboardStats] = useState<any>(null);
    const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);
    const [dashboardRecentOrders, setDashboardRecentOrders] = useState<any[]>([]);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [isLoadingNotifications, setIsLoadingNotifications] = useState(false);


    // Modal states
    const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
    const [selectedQuote, setSelectedQuote] = useState<Quote | null>(null);
    const [actionMessage, setActionMessage] = useState<string | null>(null);
    const [newOrderStatus, setNewOrderStatus] = useState<string>('');

    // Credit action confirmation modal
    const [creditActionModal, setCreditActionModal] = useState<{
        show: boolean;
        type: 'approve' | 'reject';
        request: any | null;
    }>({ show: false, type: 'approve', request: null });
    const [rejectReason, setRejectReason] = useState('');
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

    // Admin profile form state
    const [adminProfileForm, setAdminProfileForm] = useState({
        name: user?.name || '',
        phone: user?.phone || '',
    });
    const [isSavingProfile, setIsSavingProfile] = useState(false);

    // Sync admin profile form when user data changes
    useEffect(() => {
        if (user) {
            setAdminProfileForm({
                name: user.name || '',
                phone: user.phone || '',
            });
        }
    }, [user]);

    // User management states
    const [usersList, setUsersList] = useState<any[]>([]);
    const [filteredUsers, setFilteredUsers] = useState<any[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [roleFilter, setRoleFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [selectedUser, setSelectedUser] = useState<any | null>(null);
    const [showAddUserModal, setShowAddUserModal] = useState(false);
    const [newUser, setNewUser] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        role: 'B2B_CUSTOMER',
        companyName: ''
    });


    // Fetch orders when orders tab is active
    useEffect(() => {
        if (activeTab === 'orders' && orders.length === 0) {
            fetchOrders();
        }
    }, [activeTab]);

    useEffect(() => {
        if (activeTab === 'quotes' && quotes.length === 0) {
            fetchQuotes();
        }
    }, [activeTab]);

    useEffect(() => {
        if (activeTab === 'users') {
            fetchUsers();
        }
    }, [activeTab]);

    useEffect(() => {
        if (activeTab === 'credit-requests') {
            fetchCreditRequests();
        }
    }, [activeTab]);


    // Fetch dashboard data when overview is active
    useEffect(() => {
        if (activeTab === 'overview') {
            fetchDashboardData();
            fetchPendingApprovals();
        } else if (activeTab === 'notifications') {
            fetchNotifications();
        }
    }, [activeTab]);


    const fetchDashboardData = async () => {
        setIsLoadingDashboard(true);
        try {
            const [statsRes, ordersRes] = await Promise.all([
                adminApi.getDashboardStats(),
                ordersApi.list({ limit: 5 })
            ]);

            if (statsRes.success) {
                setDashboardStats(statsRes.data);
            }

            if (ordersRes.success) {
                const ordersData = (ordersRes as any).data?.data || (ordersRes as any).data || [];
                const parsedOrders = ordersData.map((o: any) => ({
                    id: o.orderNumber || o.id,
                    customer: o.user?.companyName || o.user?.name || 'Customer',
                    amount: typeof o.totalAmount === 'object' ? parseFloat(o.totalAmount) : parseFloat(o.totalAmount) || 0,
                    status: o.status,
                    date: o.createdAt.split('T')[0],
                    originalData: o // Keep for handleViewOrder
                }));
                setDashboardRecentOrders(parsedOrders);
            }
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
        } finally {
            setIsLoadingDashboard(false);
        }
    };

    const fetchPendingApprovals = async () => {

        setIsLoadingApprovals(true);
        try {
            const [quotesRes, usersRes] = await Promise.all([
                quotesApi.list({ status: 'REQUESTED' }),
                usersApi.list({ isVerified: false, isActive: true })
            ]);

            const realApprovals: any[] = [];

            if (quotesRes.success && quotesRes.data) {
                const qList = (quotesRes.data as any[]).map(q => ({
                    id: q.id,
                    type: 'quote',
                    customer: q.user?.companyName || q.user?.name || 'Customer',
                    amount: (q.totalAmount && typeof q.totalAmount === 'object') ? q.totalAmount.toNumber() : q.totalAmount || 0,
                    date: q.createdAt,
                    number: q.quoteNumber
                }));
                realApprovals.push(...qList);
            }

            if (usersRes.success && usersRes.data) {
                const uList = (usersRes.data as any[]).map(u => ({
                    id: u.id,
                    type: u.role === 'DEALER' ? 'dealer' : 'user',
                    customer: u.companyName || u.name,
                    status: 'pending',
                    date: u.createdAt,
                    number: u.id.slice(0, 8).toUpperCase()
                }));
                realApprovals.push(...uList);
            }

            // Sort by date desc
            realApprovals.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

            setApprovalsList(realApprovals);
        } catch (error) {
            console.error('Error fetching pending approvals:', error);
        } finally {
            setIsLoadingApprovals(false);
        }
    };

    const [creditRequests, setCreditRequests] = useState<any[]>([]);
    const [isLoadingCreditRequests, setIsLoadingCreditRequests] = useState(false);

    const fetchCreditRequests = async () => {
        setIsLoadingCreditRequests(true);
        try {
            const response = await creditApi.getAllRequests('PENDING');
            if (response.success && response.data) {
                setCreditRequests(response.data as any[]);
            }
        } catch (error) {
            console.error('Error fetching credit requests:', error);
        } finally {
            setIsLoadingCreditRequests(false);
        }
    };

    const handleApproveCredit = (request: any) => {
        setCreditActionModal({ show: true, type: 'approve', request });
    };

    const handleRejectCredit = (request: any) => {
        setRejectReason('');
        setCreditActionModal({ show: true, type: 'reject', request });
    };

    const confirmCreditAction = async () => {
        const { type, request } = creditActionModal;
        if (!request) return;

        try {
            if (type === 'approve') {
                await creditApi.respond(request.id, 'APPROVED');
                setToast({ message: `Credit limit approved to ₹${request.amount.toLocaleString()}!`, type: 'success' });
            } else {
                if (!rejectReason.trim()) {
                    setToast({ message: 'Please enter a rejection reason', type: 'error' });
                    return;
                }
                await creditApi.respond(request.id, 'REJECTED', rejectReason);
                setToast({ message: 'Credit request rejected', type: 'success' });
            }
            fetchCreditRequests();
            setCreditActionModal({ show: false, type: 'approve', request: null });
            setRejectReason('');
            setTimeout(() => setToast(null), 4000);
        } catch (error) {
            console.error('Error processing credit request:', error);
            setToast({ message: 'Failed to process credit request', type: 'error' });
            setTimeout(() => setToast(null), 4000);
        }
    };

    const fetchOrders = async () => {
        setIsLoadingOrders(true);
        try {
            const response = await ordersApi.list();
            const ordersData = (response as any).data?.data || (response as any).data || [];

            if (response.success && ordersData && ordersData.length > 0) {
                const parsedOrders = ordersData.map((o: any) => ({
                    id: o.id,
                    orderNumber: o.orderNumber,
                    user: o.user,
                    totalAmount: typeof o.totalAmount === 'object' ? parseFloat(o.totalAmount) : parseFloat(o.totalAmount) || 0,
                    status: o.status,
                    createdAt: o.createdAt,
                    items: o.items?.map((item: any) => ({
                        product: item.product,
                        quantity: item.quantity,
                        unitPrice: typeof item.unitPrice === 'object' ? parseFloat(item.unitPrice) : parseFloat(item.unitPrice) || 0
                    })),
                    shippingAddress: o.shippingAddress
                }));
                setOrders(parsedOrders);
            } else {
                setOrders([]);
            }

        } catch (error) {
            console.error('Error fetching orders:', error);
        } finally {
            setIsLoadingOrders(false);
        }
    };

    const fetchQuotes = async () => {
        setIsLoadingQuotes(true);
        try {
            const response = await quotesApi.list();
            if (response.success && response.data) {
                setQuotes(response.data as Quote[]);
            }
        } catch (error) {
            console.error('Error fetching quotes:', error);
        } finally {
            setIsLoadingQuotes(false);
        }
    };

    const fetchUsers = async () => {
        try {
            const response = await usersApi.list();
            if (response.success && response.data) {
                const mappedUsers = (response.data as any[]).map(u => ({
                    id: u.id,
                    name: u.name,
                    email: u.email,
                    phone: u.phone,
                    role: u.role,
                    status: !u.isActive ? 'suspended' : !u.isVerified ? 'pending' : 'active',
                    companyName: u.companyName || '',
                    createdAt: u.createdAt
                }));
                setUsersList(mappedUsers);
            }
        } catch (error) {
            console.error('Error fetching users:', error);
        }
    };

    const fetchNotifications = async () => {
        setIsLoadingNotifications(true);
        try {
            const response = await notificationsApi.list();
            if (response.success && response.data) {
                setNotifications(response.data);
            }
        } catch (error) {
            console.error('Error fetching notifications:', error);
        } finally {
            setIsLoadingNotifications(false);
        }
    };

    const handleMarkAllNotificationsRead = async () => {
        try {
            const response = await notificationsApi.markAllAsRead();
            if (response.success) {
                setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
                fetchDashboardData(); // Refresh unread count in stats
            }
        } catch (error) {
            console.error('Error marking notifications as read:', error);
        }
    };

    const handleLogout = async () => {
        await logout();
        window.location.href = '/';
    };

    // Save admin profile to backend
    const handleSaveAdminProfile = async () => {
        setIsSavingProfile(true);
        setActionMessage(null);

        try {
            const response = await authApi.updateProfile({
                name: adminProfileForm.name,
                phone: adminProfileForm.phone,
            });

            if (response.success) {
                refreshUser();
                setActionMessage('Profile saved successfully!');
            } else {
                setActionMessage('Failed to save profile: ' + (response.message || 'Unknown error'));
            }
        } catch (error) {
            console.error('Error saving profile:', error);
            setActionMessage('Error saving profile. Please try again.');
        } finally {
            setIsSavingProfile(false);
            setTimeout(() => setActionMessage(null), 3000);
        }
    };


    // View order details
    const handleViewOrder = (order: any) => {
        console.log('handleViewOrder called with:', order);

        // Helper to convert Prisma Decimal to number
        const toNumber = (val: unknown): number => {
            if (typeof val === 'number') return val;
            if (val && typeof val === 'object' && 'toNumber' in val) {
                return (val as { toNumber: () => number }).toNumber();
            }
            if (typeof val === 'string') return parseFloat(val) || 0;
            return 0;
        };

        // Convert to Order format
        const orderDetail: Order = 'orderNumber' in order
            ? {
                id: order.id,
                orderNumber: order.orderNumber,
                user: order.user,
                totalAmount: toNumber(order.totalAmount),
                status: order.status,
                createdAt: order.createdAt,
                items: order.items?.map((item: any) => ({
                    product: item.product,
                    quantity: item.quantity,
                    unitPrice: toNumber(item.unitPrice)
                })),
                shippingAddress: order.shippingAddress
            }
            : {
                id: order.id,
                orderNumber: order.id,
                user: { name: order.customer },
                totalAmount: order.amount,
                status: order.status.toUpperCase(),
                createdAt: order.date,
                items: [
                    { product: { name: 'American Walnut Classic' }, quantity: 25, unitPrice: 2450 },
                    { product: { name: 'Nordic Oak Natural' }, quantity: 15, unitPrice: 2680 },
                ],
                shippingAddress: { street: 'Block A, Sunshine Complex', city: 'Mumbai', state: 'Maharashtra', pincode: '400069' }
            };

        console.log('Setting selectedOrder:', orderDetail);
        setSelectedOrder(orderDetail);
        setNewOrderStatus(orderDetail.status);
    };

    // Download Invoice as printable HTML - Premium Design
    const handleDownloadInvoice = (order: any) => {
        const invoiceDate = new Date(order.createdAt);
        const dueDate = new Date(invoiceDate);
        dueDate.setDate(dueDate.getDate() + 30);

        const subtotal = order.items?.reduce((sum: number, item: any) =>
            sum + ((item.quantity || 0) * (item.unitPrice || 0)), 0) || order.totalAmount || 0;
        const gstAmount = Math.round(subtotal * 0.18);
        const grandTotal = order.totalAmount || (subtotal + gstAmount);

        const invoiceHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Invoice ${order.orderNumber} | Homelia</title>
    <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Inter:wght@300;400;500;600&display=swap" rel="stylesheet">
    <style>
        :root {
            --charcoal: #2C2C2C;
            --brass: #A69070;
            --brass-dark: #8B7A5C;
            --ivory: #FAF9F7;
            --linen: #F7F5F2;
            --stone: #E8E4DF;
            --gray: #78716C;
            --gray-light: #A8A29E;
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        @page { size: A4; margin: 0; }
        body { font-family: 'Inter', sans-serif; font-weight: 300; font-size: 13px; line-height: 1.6; color: var(--charcoal); background: #fff; }
        .container { max-width: 800px; margin: 0 auto; padding: 60px 50px; }
        
        .header { display: flex; justify-content: space-between; align-items: flex-start; padding-bottom: 40px; border-bottom: 1px solid var(--stone); margin-bottom: 40px; }
        .brand-logo { font-family: 'Cormorant Garamond', serif; font-size: 36px; font-weight: 500; color: var(--charcoal); letter-spacing: -0.5px; margin-bottom: 8px; }
        .brand-tagline { font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: var(--gray); margin-bottom: 4px; }
        .brand-contact { font-size: 11px; color: var(--gray-light); line-height: 1.8; }
        .invoice-title { font-family: 'Cormorant Garamond', serif; font-size: 14px; letter-spacing: 4px; text-transform: uppercase; color: var(--brass); margin-bottom: 16px; text-align: right; }
        .invoice-meta { font-size: 12px; color: var(--gray); line-height: 2; text-align: right; }
        .invoice-meta strong { color: var(--charcoal); font-weight: 500; }
        
        .parties { display: flex; justify-content: space-between; margin-bottom: 50px; }
        .party { width: 45%; }
        .party-label { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: var(--brass); margin-bottom: 12px; display: flex; align-items: center; gap: 8px; }
        .party-label::after { content: ''; flex: 1; height: 1px; background: var(--stone); }
        .party-name { font-family: 'Cormorant Garamond', serif; font-size: 18px; font-weight: 500; color: var(--charcoal); margin-bottom: 8px; }
        .party-details { font-size: 12px; color: var(--gray); line-height: 1.8; }
        .gstin { margin-top: 8px; font-size: 11px; color: var(--gray-light); }
        
        table { width: 100%; border-collapse: collapse; margin-bottom: 40px; }
        th { font-size: 10px; font-weight: 500; letter-spacing: 1.5px; text-transform: uppercase; color: var(--gray); padding: 16px 12px; border-bottom: 2px solid var(--charcoal); text-align: left; }
        th:last-child { text-align: right; }
        td { padding: 20px 12px; border-bottom: 1px solid var(--stone); vertical-align: top; }
        tbody tr:last-child td { border-bottom: 2px solid var(--charcoal); }
        .item-num { color: var(--gray-light); font-size: 12px; }
        .item-name { font-weight: 400; color: var(--charcoal); }
        .item-sku { font-size: 11px; color: var(--gray-light); margin-top: 4px; }
        .text-right { text-align: right; }
        .amount { font-weight: 500; }
        
        .totals { display: flex; justify-content: flex-end; margin-bottom: 50px; }
        .totals-table { width: 280px; }
        .totals-row { display: flex; justify-content: space-between; padding: 10px 0; font-size: 13px; color: var(--gray); }
        .totals-row.subtotal { border-bottom: 1px solid var(--stone); }
        .totals-row.grand { margin-top: 12px; padding: 16px 0; border-top: 2px solid var(--charcoal); font-size: 16px; color: var(--charcoal); }
        .totals-row.grand .label { font-family: 'Cormorant Garamond', serif; font-size: 14px; letter-spacing: 1px; text-transform: uppercase; }
        .totals-row.grand .value { font-weight: 600; font-size: 18px; }
        
        .payment { background: var(--linen); padding: 24px 28px; margin-bottom: 40px; border-left: 3px solid var(--brass); }
        .payment-title { font-size: 10px; letter-spacing: 2px; text-transform: uppercase; color: var(--brass); margin-bottom: 12px; }
        .payment-details { font-size: 12px; color: var(--gray); line-height: 1.8; }
        .payment-details strong { color: var(--charcoal); font-weight: 500; }
        
        .footer { text-align: center; padding-top: 30px; border-top: 1px solid var(--stone); }
        .footer-msg { font-family: 'Cormorant Garamond', serif; font-size: 18px; font-style: italic; color: var(--charcoal); margin-bottom: 16px; }
        .footer-brand { font-size: 11px; letter-spacing: 3px; text-transform: uppercase; color: var(--brass); margin-bottom: 8px; }
        .footer-contact { font-size: 11px; color: var(--gray-light); }
        .footer-legal { margin-top: 20px; font-size: 10px; color: var(--gray-light); }
        
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } .container { padding: 40px; } }
    </style>
</head>
<body>
    <div class="container">
        <header class="header">
            <div>
                <div class="brand-logo">Homelia</div>
                <div class="brand-tagline">Premium Laminates & Surfaces</div>
                <div class="brand-contact">GSTIN: 27AABCH1234F1ZP<br>Patna, Bihar, India</div>
            </div>
            <div>
                <div class="invoice-title">Invoice</div>
                <div class="invoice-meta">
                    <strong>No.</strong> ${order.orderNumber}<br>
                    <strong>Date</strong> ${invoiceDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}<br>
                    <strong>Due</strong> ${dueDate.toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })}
                </div>
            </div>
        </header>
        
        <section class="parties">
            <div class="party">
                <div class="party-label">Billed To</div>
                <div class="party-name">${order.user?.companyName || order.user?.name || 'Customer'}</div>
                <div class="party-details">
                    ${order.user?.name ? order.user.name + '<br>' : ''}
                    ${order.shippingAddress?.street || ''}<br>
                    ${order.shippingAddress?.city || ''}${order.shippingAddress?.state ? ', ' + order.shippingAddress.state : ''} ${order.shippingAddress?.postalCode || ''}
                    <div class="gstin">GSTIN: ${order.user?.gstNumber || 'N/A'}</div>
                </div>
            </div>
            <div class="party">
                <div class="party-label">Shipped To</div>
                <div class="party-name">${order.shippingAddress?.city || 'Same as billing'}</div>
                <div class="party-details">
                    ${order.shippingAddress?.street || ''}<br>
                    ${order.shippingAddress?.city || ''}${order.shippingAddress?.state ? ', ' + order.shippingAddress.state : ''}<br>
                    ${order.shippingAddress?.postalCode || ''}
                </div>
            </div>
        </section>
        
        <table>
            <thead>
                <tr>
                    <th style="width: 40px;">#</th>
                    <th>Description</th>
                    <th style="width: 80px;">Qty</th>
                    <th style="width: 120px;">Rate</th>
                    <th style="width: 120px;">Amount</th>
                </tr>
            </thead>
            <tbody>
                ${order.items?.map((item: any, idx: number) => `
                    <tr>
                        <td class="item-num">${String(idx + 1).padStart(2, '0')}</td>
                        <td><div class="item-name">${item.product?.name || 'Product'}</div><div class="item-sku">${item.product?.sku || ''}</div></td>
                        <td>${item.quantity || 0} sheets</td>
                        <td>₹${(item.unitPrice || 0).toLocaleString('en-IN')}</td>
                        <td class="text-right amount">₹${((item.quantity || 0) * (item.unitPrice || 0)).toLocaleString('en-IN')}</td>
                    </tr>
                `).join('') || '<tr><td colspan="5" style="text-align: center; padding: 40px;">No items</td></tr>'}
            </tbody>
        </table>
        
        <section class="totals">
            <div class="totals-table">
                <div class="totals-row subtotal"><span class="label">Subtotal</span><span class="value">₹${subtotal.toLocaleString('en-IN')}</span></div>
                <div class="totals-row"><span class="label">GST @ 18%</span><span class="value">₹${gstAmount.toLocaleString('en-IN')}</span></div>
                <div class="totals-row"><span class="label">Freight</span><span class="value">₹${(order.freightCharges || 0).toLocaleString('en-IN')}</span></div>
                <div class="totals-row grand"><span class="label">Total Due</span><span class="value">₹${grandTotal.toLocaleString('en-IN')}</span></div>
            </div>
        </section>
        
        <section class="payment">
            <div class="payment-title">Payment Information</div>
            <div class="payment-details">
                <strong>Payment Method:</strong> Cash On Delivery (COD)<br>
                <strong>Payment Due:</strong> Upon delivery<br>
                <strong>Terms:</strong> Full payment required at the time of delivery. Please keep exact change ready.
            </div>
        </section>
        
        <footer class="footer">
            <div class="footer-msg">Thank you for choosing Homelia</div>
            <div class="footer-brand">Crafted for Quiet Living</div>
            <div class="footer-contact">contact@homelia.in • +91 98352 68202 • www.homelia.studio</div>
            <div class="footer-legal">This is a computer-generated invoice and does not require a signature.</div>
        </footer>
    </div>
    <script>window.onload = function() { window.print(); }</script>
</body>
</html>`;

        const printWindow = window.open('', '_blank');
        if (printWindow) {
            printWindow.document.write(invoiceHtml);
            printWindow.document.close();
        }
    };

    // Handle approve quote
    const handleApproveQuote = async (quoteId: string) => {
        try {
            const response = await quotesApi.approve(quoteId);
            if (response.success) {
                setActionMessage(`Quote ${quoteId} approved successfully!`);
                // Update local state
                setQuotes(prev => prev.map(q => q.id === quoteId ? { ...q, status: 'APPROVED' } : q));
            } else {
                setActionMessage(`Failed to approve: ${response.message || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Error approving quote:', error);
            // Still update locally for demo data
            setQuotes(prev => prev.map(q => q.id === quoteId ? { ...q, status: 'APPROVED' } : q));
            setActionMessage('Quote approved (demo mode)');
        }
        setTimeout(() => setActionMessage(null), 3000);
    };

    // Handle reject quote
    const handleRejectQuote = async (quoteId: string) => {
        try {
            const response = await quotesApi.reject(quoteId, 'Rejected by admin');
            if (response.success) {
                setActionMessage(`Quote ${quoteId} rejected.`);
                // Update local state
                setQuotes(prev => prev.map(q => q.id === quoteId ? { ...q, status: 'REJECTED' } : q));
            } else {
                setActionMessage(`Failed to reject: ${response.message || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Error rejecting quote:', error);
            // Still update locally for demo data
            setQuotes(prev => prev.map(q => q.id === quoteId ? { ...q, status: 'REJECTED' } : q));
            setActionMessage('Quote rejected (demo mode)');
        }
        setTimeout(() => setActionMessage(null), 3000);
    };

    // Handle update order status
    const handleUpdateOrderStatus = async () => {
        if (!selectedOrder || !newOrderStatus) {
            setActionMessage('Please select a status');
            setTimeout(() => setActionMessage(null), 3000);
            return;
        }

        try {
            // Call backend API to persist the change
            const response = await ordersApi.updateStatus(selectedOrder.id, newOrderStatus);

            if (response.success) {
                // Update local orders list
                setOrders(prev => prev.map(o =>
                    o.id === selectedOrder.id ? { ...o, status: newOrderStatus } : o
                ));

                // Update dashboard recent orders list if it exists there
                setDashboardRecentOrders(prev => prev.map(o =>
                    o.id === selectedOrder.id ? { ...o, status: newOrderStatus } : o
                ));

                // Update selected order display
                setSelectedOrder({ ...selectedOrder, status: newOrderStatus });

                setActionMessage(`Order ${selectedOrder.orderNumber} status updated to ${newOrderStatus}!`);

                // Refresh dashboard stats to reflect changes (e.g. pending count)
                fetchDashboardData();
            } else {
                setActionMessage(`Failed to update status: ${response.message || 'Unknown error'}`);
            }
        } catch (error) {
            console.error('Error updating order status:', error);
            setActionMessage('Error updating order status. Please try again.');
        }

        setTimeout(() => setActionMessage(null), 3000);
    };

    // User management: Filter users based on search, role, and status
    useEffect(() => {
        let result = usersList;

        if (searchQuery) {
            result = result.filter(u =>
                u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                u.companyName.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }

        if (roleFilter) {
            result = result.filter(u => u.role === roleFilter);
        }

        if (statusFilter) {
            result = result.filter(u => u.status === statusFilter);
        }

        setFilteredUsers(result);
    }, [searchQuery, roleFilter, statusFilter, usersList]);

    const handleViewUser = (userItem: any) => {
        setSelectedUser(userItem);
    };


    // User management: Approve user
    const handleApproveUser = async (userId: string) => {
        try {
            const response = await usersApi.verify(userId);
            if (response.success) {
                setUsersList(prev => prev.map(u =>
                    u.id === userId ? { ...u, status: 'active' } : u
                ));
                // Also update approvalsList if it exists there
                setApprovalsList(prev => prev.filter(item => item.id !== userId));
                setActionMessage('User approved successfully!');
            } else {
                setActionMessage(`Failed: ${response.message}`);
            }
        } catch (error) {
            console.error('Error approving user:', error);
        }
        setTimeout(() => setActionMessage(null), 3000);
    };

    // User management: Reject/suspend user
    const handleRejectUser = async (userId: string) => {
        try {
            // Deactivate user
            const response = await usersApi.updateStatus(userId, false);
            if (response.success) {
                setUsersList(prev => prev.map(u => u.id === userId ? { ...u, status: 'suspended' } : u));
                setApprovalsList(prev => prev.filter(item => item.id !== userId));
                setActionMessage('User account suspended.');
            } else {
                setActionMessage(`Failed: ${response.message}`);
            }
        } catch (error) {
            console.error('Error rejecting user:', error);
        }
        setTimeout(() => setActionMessage(null), 3000);
    };


    // User management: Add new user
    const handleAddUser = async () => {
        if (!newUser.name || !newUser.email || !newUser.password) {
            setActionMessage('Please fill in all required fields');
            setTimeout(() => setActionMessage(null), 3000);
            return;
        }

        try {
            const response = await usersApi.create({
                name: newUser.name,
                email: newUser.email,
                phone: newUser.phone || '+91 00000 00000',
                password: newUser.password,
                role: newUser.role,
                companyName: newUser.companyName
            });

            if (response.success) {
                setActionMessage('User created successfully!');
                setShowAddUserModal(false);
                setNewUser({
                    name: '',
                    email: '',
                    phone: '',
                    password: '',
                    role: 'B2B_CUSTOMER',
                    companyName: ''
                });
                fetchUsers(); // Refresh list
            } else {
                setActionMessage(`Failed to create user: ${response.message}`);
            }
        } catch (error) {
            console.error('Error adding user:', error);
            setActionMessage('Error adding user. Please try again.');
        }
        setTimeout(() => setActionMessage(null), 3000);
    };

    // User management: Delete user
    const handleDeleteUser = async (userId: string) => {
        if (!window.confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
            return;
        }

        try {
            const response = await usersApi.delete(userId);
            if (response.success) {
                setActionMessage('User deleted successfully');
                setUsersList(prev => prev.filter(u => u.id !== userId));
            } else {
                setActionMessage(`Failed: ${response.message}`);
            }
        } catch (error) {
            console.error('Error deleting user:', error);
        }
        setTimeout(() => setActionMessage(null), 3000);
    };


    // ---------- Redesign: view state, derived data and helpers ----------
    const [orderSearch, setOrderSearch] = useState('');
    const [orderStatusFilter, setOrderStatusFilter] = useState('');
    const [quoteView, setQuoteView] = useState<'all' | 'pending'>('all');
    const [creditView, setCreditView] = useState<'pending' | 'history'>('pending');
    const [creditHistory, setCreditHistory] = useState<any[]>([]);
    const [isLoadingCreditHistory, setIsLoadingCreditHistory] = useState(false);
    // Actions menu is fixed-positioned from its button so a scrolling table never clips it
    const [openUserMenu, setOpenUserMenu] = useState<{ id: string; right: number; top?: number; bottom?: number } | null>(null);
    const [expandedNotifications, setExpandedNotifications] = useState<string[]>([]);
    const [totalUsers, setTotalUsers] = useState<number | null>(null);
    const [pendingCreditCount, setPendingCreditCount] = useState(0);
    const [orderStatusCounts, setOrderStatusCounts] = useState<Record<string, number> | null>(null);

    const fetchOverviewCounts = async () => {
        try {
            const [usersRes, creditRes] = await Promise.all([
                usersApi.list({ limit: 1 }),
                creditApi.getAllRequests('PENDING'),
            ]);
            const total = (usersRes as any).pagination?.total;
            if (usersRes.success) setTotalUsers(typeof total === 'number' ? total : (usersRes.data as any[] | undefined)?.length ?? 0);
            if (creditRes.success) setPendingCreditCount(((creditRes.data as any[]) || []).length);
        } catch (error) {
            console.error('Error fetching overview counts:', error);
        }
    };

    const fetchCreditHistory = async () => {
        setIsLoadingCreditHistory(true);
        try {
            const response = await creditApi.getAllRequests();
            if (response.success && response.data) {
                setCreditHistory((response.data as any[]).filter(r => r.status !== 'PENDING'));
            }
        } catch (error) {
            console.error('Error fetching credit history:', error);
        } finally {
            setIsLoadingCreditHistory(false);
        }
    };

    // Counts per order status, read from each filtered list's total so they stay right beyond one page
    const fetchOrderStatusCounts = async () => {
        try {
            const results = await Promise.all(ORDER_STATUSES.map(status => ordersApi.list({ status, limit: 1 })));
            const counts: Record<string, number> = {};
            results.forEach((res, i) => {
                const total = (res as any).pagination?.total;
                counts[ORDER_STATUSES[i]] = typeof total === 'number' ? total : 0;
            });
            setOrderStatusCounts(counts);
        } catch (error) {
            console.error('Error fetching order status counts:', error);
        }
    };

    useEffect(() => {
        if (activeTab === 'overview') fetchOverviewCounts();
        if (activeTab === 'reports') {
            fetchOrderStatusCounts();
            if (!dashboardStats) fetchDashboardData();
        }
    }, [activeTab]);

    useEffect(() => {
        if (activeTab === 'credit-requests' && creditView === 'history') fetchCreditHistory();
    }, [activeTab, creditView]);

    // Close the user actions menu on any outside click, scroll or resize
    useEffect(() => {
        if (!openUserMenu) return;
        const close = () => setOpenUserMenu(null);
        document.addEventListener('click', close);
        window.addEventListener('scroll', close, true);
        window.addEventListener('resize', close);
        return () => {
            document.removeEventListener('click', close);
            window.removeEventListener('scroll', close, true);
            window.removeEventListener('resize', close);
        };
    }, [openUserMenu]);

    const toggleUserMenu = (id: string, button: HTMLElement) => {
        if (openUserMenu?.id === id) return setOpenUserMenu(null);
        const rect = button.getBoundingClientRect();
        const right = window.innerWidth - rect.right;
        const openUp = rect.bottom + 170 > window.innerHeight;
        setOpenUserMenu(openUp ? { id, right, bottom: window.innerHeight - rect.top + 6 } : { id, right, top: rect.bottom + 6 });
    };

    // Escape closes whichever dialog or menu is open
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setOpenUserMenu(null);
            setSelectedOrder(null);
            setSelectedQuote(null);
            setSelectedUser(null);
            setShowAddUserModal(false);
            setCreditActionModal(prev => prev.show ? { show: false, type: 'approve', request: null } : prev);
            setSidebarOpen(false);
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    const goTo = (tab: string) => {
        setActiveTab(tab);
        setSidebarOpen(false);
        window.scrollTo(0, 0);
    };

    const filteredOrders = useMemo(() => {
        const q = orderSearch.trim().toLowerCase();
        return orders.filter(o =>
            (!orderStatusFilter || o.status === orderStatusFilter) &&
            (!q || [o.orderNumber, o.user?.name, o.user?.companyName].some(v => v?.toLowerCase().includes(q)))
        );
    }, [orders, orderSearch, orderStatusFilter]);

    const visibleQuotes = quoteView === 'pending' ? quotes.filter(q => PENDING_QUOTE_STATUSES.includes(q.status)) : quotes;

    // Group notifications by day, then by the order, quote or user they refer to
    const notificationDays = useMemo(() => {
        const days: { key: string; label: string; groups: { key: string; items: Notification[] }[] }[] = [];
        const sorted = [...notifications].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        for (const n of sorted) {
            const date = new Date(n.createdAt);
            const dayKey = date.toDateString();
            let day = days.find(d => d.key === dayKey);
            if (!day) {
                day = { key: dayKey, label: date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), groups: [] };
                days.push(day);
            }
            const groupKey = `${dayKey}|${notificationGroupKey(n)}`;
            const group = day.groups.find(g => g.key === groupKey);
            if (group) group.items.push(n); else day.groups.push({ key: groupKey, items: [n] });
        }
        return days;
    }, [notifications]);

    const unreadCount = dashboardStats?.notifications?.unread ?? notifications.filter(n => !n.isRead).length;
    const pendingAccountCount = approvalsList.filter(item => item.type !== 'quote').length;
    const initial = (user?.name || 'Admin').trim().charAt(0).toUpperCase();
    const closeCreditModal = () => setCreditActionModal({ show: false, type: 'approve', request: null });

    const navItems = [
        { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
        { id: 'orders', label: 'Orders', icon: ShoppingCart },
        { id: 'quotes', label: 'Quotes', icon: FileText },
        { id: 'credit-requests', label: 'Credit requests', icon: IndianRupee },
        { id: 'users', label: 'Users', icon: Users },
        { id: 'products', label: 'Products', icon: Package },
    ];
    const secondaryNavItems = [
        { id: 'reports', label: 'Reports', icon: BarChart3 },
        { id: 'notifications', label: 'Notifications', icon: Bell },
        { id: 'settings', label: 'Settings', icon: Settings },
    ];

    const loadingRow = (colSpan: number, label: string) => (
        <tr><td colSpan={colSpan} className="adm-table-message"><span className="adm-loading" role="status"><Loader2 className="animate-spin" aria-hidden="true" /> {label}</span></td></tr>
    );

    return (
        <div className="admin-dashboard">
            {actionMessage && (
                <div className="adm-toast" role="status">
                    <CheckCircle aria-hidden="true" />
                    <span>{actionMessage}</span>
                </div>
            )}

            {toast && (
                <div className={`adm-toast ${toast.type === 'error' ? 'adm-toast--error' : ''}`} role="status">
                    {toast.type === 'success' ? <CheckCircle aria-hidden="true" /> : <AlertCircle aria-hidden="true" />}
                    <span>{toast.message}</span>
                    <button type="button" className="adm-toast-close" onClick={() => setToast(null)} aria-label="Dismiss"><X aria-hidden="true" /></button>
                </div>
            )}

            {/* Order detail */}
            {selectedOrder && (
                <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
                    <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="order-dialog-title" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 id="order-dialog-title">Order details</h2>
                            <button type="button" className="close-btn" onClick={() => setSelectedOrder(null)} aria-label="Close"><X aria-hidden="true" /></button>
                        </div>
                        <div className="modal-body">
                            <div className="adm-detail-head">
                                <div>
                                    <h3>{selectedOrder.orderNumber}</h3>
                                    <p>Placed on {formatDate(selectedOrder.createdAt)}</p>
                                </div>
                                <span className={`adm-pill adm-pill--${selectedOrder.status.toLowerCase()}`}>{statusLabel(selectedOrder.status)}</span>
                            </div>
                            <div className="order-detail-section">
                                <h4>Customer</h4>
                                <p>{selectedOrder.user?.companyName || selectedOrder.user?.name || 'Customer'}</p>
                            </div>
                            {selectedOrder.items && selectedOrder.items.length > 0 && (
                                <div className="order-detail-section">
                                    <h4>Products</h4>
                                    <table className="order-items-table">
                                        <thead><tr><th>Product</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
                                        <tbody>
                                            {selectedOrder.items.map((item, i) => (
                                                <tr key={i}>
                                                    <td>{item.product?.name || 'Product'}</td>
                                                    <td>{item.quantity}</td>
                                                    <td>{formatPrice(item.unitPrice)}</td>
                                                    <td>{formatPrice(item.quantity * item.unitPrice)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                            {selectedOrder.shippingAddress && (
                                <div className="order-detail-section">
                                    <h4>Shipping address</h4>
                                    <p>
                                        {[selectedOrder.shippingAddress.street, selectedOrder.shippingAddress.city].filter(Boolean).join(', ')}<br />
                                        {[selectedOrder.shippingAddress.state, selectedOrder.shippingAddress.pincode].filter(Boolean).join(' - ')}
                                    </p>
                                </div>
                            )}
                            <div className="order-detail-section">
                                <h4>Order total</h4>
                                <p className="adm-detail-total">{formatPrice(selectedOrder.totalAmount)}</p>
                            </div>
                            <div className="order-detail-section">
                                <label htmlFor="order-status-select"><h4>Update status</h4></label>
                                <div className="adm-select">
                                    <select id="order-status-select" value={newOrderStatus || selectedOrder.status} onChange={(e) => setNewOrderStatus(e.target.value)}>
                                        {ORDER_STATUSES.map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}
                                    </select>
                                    <ChevronDown aria-hidden="true" />
                                </div>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="adm-btn adm-btn--outline" onClick={() => { handleDownloadInvoice(selectedOrder); }}><Download aria-hidden="true" /> Download invoice</button>
                            <button type="button" className="adm-btn adm-btn--primary" onClick={handleUpdateOrderStatus}>Update status</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Quote detail */}
            {selectedQuote && (
                <div className="modal-overlay" onClick={() => setSelectedQuote(null)}>
                    <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="quote-dialog-title" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 id="quote-dialog-title">Quote details</h2>
                            <button type="button" className="close-btn" onClick={() => setSelectedQuote(null)} aria-label="Close"><X aria-hidden="true" /></button>
                        </div>
                        <div className="modal-body">
                            <div className="adm-detail-head">
                                <div>
                                    <h3>{selectedQuote.quoteNumber}</h3>
                                    <p>Submitted on {formatDate(selectedQuote.createdAt)}</p>
                                </div>
                                <span className={`adm-pill adm-pill--${selectedQuote.status.toLowerCase()}`}>{statusLabel(selectedQuote.status)}</span>
                            </div>
                            <div className="order-detail-section">
                                <h4>Requested by</h4>
                                <p>{selectedQuote.user?.companyName || selectedQuote.user?.name || 'Customer'}</p>
                            </div>
                            {selectedQuote.items && selectedQuote.items.length > 0 && (
                                <div className="order-detail-section">
                                    <h4>Requested products</h4>
                                    <table className="order-items-table">
                                        <thead><tr><th>Product</th><th>Qty</th><th>Quoted price</th></tr></thead>
                                        <tbody>
                                            {selectedQuote.items.map((item, i) => (
                                                <tr key={i}>
                                                    <td>{item.product?.name || 'Product'}</td>
                                                    <td>{item.requestedQty}</td>
                                                    <td>{item.quotedPrice ? formatPrice(item.quotedPrice) : 'Pending'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                            {selectedQuote.notes && (
                                <div className="order-detail-section">
                                    <h4>Notes</h4>
                                    <p>{selectedQuote.notes}</p>
                                </div>
                            )}
                            {selectedQuote.totalAmount ? (
                                <div className="order-detail-section">
                                    <h4>Total amount</h4>
                                    <p className="adm-detail-total">{formatPrice(selectedQuote.totalAmount)}</p>
                                </div>
                            ) : null}
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="adm-btn adm-btn--outline" onClick={() => setSelectedQuote(null)}>Close</button>
                            {canReviewQuote(selectedQuote.status) && (
                                <>
                                    <button type="button" className="adm-btn adm-btn--danger" onClick={() => { handleRejectQuote(selectedQuote.id); setSelectedQuote(null); }}>Reject</button>
                                    <button type="button" className="adm-btn adm-btn--primary" onClick={() => { handleApproveQuote(selectedQuote.id); setSelectedQuote(null); }}>Approve quote</button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* User detail */}
            {selectedUser && (
                <div className="modal-overlay" onClick={() => setSelectedUser(null)}>
                    <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="user-dialog-title" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 id="user-dialog-title">User details</h2>
                            <button type="button" className="close-btn" onClick={() => setSelectedUser(null)} aria-label="Close"><X aria-hidden="true" /></button>
                        </div>
                        <div className="modal-body">
                            <div className="adm-detail-head">
                                <div>
                                    <h3>{selectedUser.name}</h3>
                                    <p>{selectedUser.email}</p>
                                </div>
                                <span className={`adm-pill adm-pill--${selectedUser.status}`}>{statusLabel(selectedUser.status)}</span>
                            </div>
                            <dl className="adm-detail-list">
                                <div><dt>Phone</dt><dd>{selectedUser.phone || '—'}</dd></div>
                                <div><dt>Company</dt><dd>{selectedUser.companyName || '—'}</dd></div>
                                <div><dt>Role</dt><dd>{roleLabel(selectedUser.role)}</dd></div>
                                <div><dt>Joined</dt><dd>{formatDate(selectedUser.createdAt)}</dd></div>
                            </dl>
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="adm-btn adm-btn--outline" onClick={() => setSelectedUser(null)}>Close</button>
                            {selectedUser.status === 'pending' && (
                                <button type="button" className="adm-btn adm-btn--primary" onClick={() => { handleApproveUser(selectedUser.id); setSelectedUser(null); }}>Approve user</button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Add user */}
            {showAddUserModal && (
                <div className="modal-overlay" onClick={() => setShowAddUserModal(false)}>
                    <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="add-user-title" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 id="add-user-title">Add user</h2>
                            <button type="button" className="close-btn" onClick={() => setShowAddUserModal(false)} aria-label="Close"><X aria-hidden="true" /></button>
                        </div>
                        <div className="modal-body adm-form-grid">
                            <label className="adm-field">Full name *<input type="text" value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} placeholder="Enter full name" /></label>
                            <label className="adm-field">Email *<input type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} placeholder="Enter email" /></label>
                            <label className="adm-field">Phone<input type="tel" value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })} placeholder="+91 98765 43210" /></label>
                            <label className="adm-field">Password *<input type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} placeholder="Enter password" autoComplete="new-password" /></label>
                            <label className="adm-field">Role
                                <span className="adm-select">
                                    <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}>
                                        <option value="B2B_CUSTOMER">B2B customer</option>
                                        <option value="DEALER">Dealer</option>
                                        <option value="ADMIN">Admin</option>
                                    </select>
                                    <ChevronDown aria-hidden="true" />
                                </span>
                            </label>
                            <label className="adm-field">Company name<input type="text" value={newUser.companyName} onChange={(e) => setNewUser({ ...newUser, companyName: e.target.value })} placeholder="Enter company name" /></label>
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="adm-btn adm-btn--outline" onClick={() => setShowAddUserModal(false)}>Cancel</button>
                            <button type="button" className="adm-btn adm-btn--primary" onClick={handleAddUser}>Add user</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Credit approve / reject */}
            {creditActionModal.show && (
                <div className="modal-overlay" onClick={closeCreditModal}>
                    <div className="modal-content adm-modal-sm" role="dialog" aria-modal="true" aria-labelledby="credit-dialog-title" onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <h2 id="credit-dialog-title">{creditActionModal.type === 'approve' ? 'Approve credit request' : 'Reject credit request'}</h2>
                            <button type="button" className="close-btn" onClick={closeCreditModal} aria-label="Close"><X aria-hidden="true" /></button>
                        </div>
                        <div className="modal-body">
                            {creditActionModal.request && (
                                <dl className="adm-detail-list">
                                    <div><dt>Dealer</dt><dd>{creditActionModal.request.user?.companyName || creditActionModal.request.user?.name}</dd></div>
                                    <div><dt>Requested limit</dt><dd>{formatPrice(creditActionModal.request.amount || 0)}</dd></div>
                                    <div><dt>Current limit</dt><dd>{formatPrice(creditActionModal.request.currentLimit || 0)}</dd></div>
                                </dl>
                            )}
                            {creditActionModal.type === 'approve' ? (
                                <p className="adm-modal-note">Approve this credit limit increase?</p>
                            ) : (
                                <label className="adm-field">Rejection reason
                                    <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Explain why the request was rejected" rows={3} />
                                </label>
                            )}
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="adm-btn adm-btn--outline" onClick={closeCreditModal}>Cancel</button>
                            <button type="button" className={`adm-btn ${creditActionModal.type === 'approve' ? 'adm-btn--primary' : 'adm-btn--danger'}`} onClick={confirmCreditAction}>
                                {creditActionModal.type === 'approve' ? 'Approve' : 'Reject'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {showInvoiceModal && (
                <ManualInvoiceModal
                    onClose={() => setShowInvoiceModal(false)}
                    onSuccess={() => {
                        fetchOrders();
                        setShowInvoiceModal(false);
                    }}
                />
            )}

            <div className={`adm-scrim ${sidebarOpen ? 'is-open' : ''}`} onClick={() => setSidebarOpen(false)} aria-hidden="true" />

            {/* Sidebar */}
            <aside className={`admin-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Admin">
                <div className="adm-brand">
                    <img src={editorialImage('homelia-wordmark-light')} width="480" height="210" alt="Homelia" />
                    <span>Admin</span>
                </div>
                <nav className="adm-nav" aria-label="Admin sections">
                    <ul>
                        {navItems.map(({ id, label, icon: Icon }) => (
                            <li key={id}>
                                <button type="button" className={`adm-nav-item ${activeTab === id ? 'is-active' : ''}`} aria-current={activeTab === id ? 'page' : undefined} onClick={() => goTo(id)}>
                                    <Icon aria-hidden="true" /> {label}
                                </button>
                            </li>
                        ))}
                    </ul>
                    <ul>
                        {secondaryNavItems.map(({ id, label, icon: Icon }) => (
                            <li key={id}>
                                <button type="button" className={`adm-nav-item ${activeTab === id ? 'is-active' : ''}`} aria-current={activeTab === id ? 'page' : undefined} onClick={() => goTo(id)}>
                                    <Icon aria-hidden="true" /> {label}
                                </button>
                            </li>
                        ))}
                    </ul>
                </nav>
                <div className="adm-sidebar-foot">
                    <div className="adm-user">
                        <span className="adm-avatar" aria-hidden="true">{initial}</span>
                        <span className="adm-user-copy">
                            <strong>{user?.name || 'Admin'}</strong>
                            <span>Administrator</span>
                        </span>
                    </div>
                    <button type="button" className="adm-nav-item" onClick={handleLogout}><LogOut aria-hidden="true" /> Sign out</button>
                </div>
            </aside>

            <div className="admin-main">
                <header className="adm-topbar">
                    <button type="button" className="adm-menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open menu" aria-expanded={sidebarOpen}><Menu aria-hidden="true" /></button>
                    <nav className="adm-crumb" aria-label="Breadcrumb">
                        <span>Workspace</span>
                        <span aria-hidden="true">/</span>
                        <span aria-current="page">{TAB_TITLES[activeTab]}</span>
                    </nav>
                    <div className="adm-topbar-actions">
                        <button type="button" className="adm-bell" onClick={() => goTo('notifications')} aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}>
                            <Bell aria-hidden="true" />
                            {unreadCount > 0 && <span className="adm-bell-dot" aria-hidden="true" />}
                        </button>
                        <span className="adm-topbar-rule" aria-hidden="true" />
                        <button type="button" className="adm-avatar adm-avatar--button" onClick={() => goTo('settings')} aria-label="Account settings">{initial}</button>
                    </div>
                </header>

                <main className="adm-content" id="admin-content">
                    {/* Dashboard */}
                    {activeTab === 'overview' && (
                        <>
                            <div className="adm-page-head">
                                <h1>Dashboard</h1>
                                <p className="adm-date">{formatDate(new Date().toISOString())}</p>
                            </div>

                            <dl className="adm-stats">
                                <div><dt>Total revenue</dt><dd>{formatPrice(dashboardStats?.revenue?.total || 0)}</dd></div>
                                <div><dt>Today’s orders</dt><dd>{dashboardStats?.orders?.today ?? 0}</dd></div>
                                <div><dt>Pending orders</dt><dd>{dashboardStats?.orders?.pending ?? 0}</dd></div>
                                <div><dt>Total users</dt><dd>{totalUsers ?? '—'}</dd></div>
                            </dl>

                            <div className="adm-overview-grid">
                                <section className="adm-card" aria-labelledby="recent-orders-title">
                                    <div className="adm-card-head">
                                        <h2 id="recent-orders-title">Recent orders</h2>
                                        <button type="button" className="adm-text-link" onClick={() => goTo('orders')}>View orders <ArrowRight aria-hidden="true" /></button>
                                    </div>
                                    <div className="adm-table-wrap">
                                        <table className="adm-table">
                                            <thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Status</th></tr></thead>
                                            <tbody>
                                                {isLoadingDashboard ? loadingRow(4, 'Loading orders…') : dashboardRecentOrders.length === 0 ? (
                                                    <tr><td colSpan={4} className="adm-table-message">No orders yet.</td></tr>
                                                ) : dashboardRecentOrders.map(order => (
                                                    <tr key={order.id}>
                                                        <td><button type="button" className="adm-row-link" onClick={() => handleViewOrder(order.originalData)}>{order.id}</button></td>
                                                        <td>{order.customer}</td>
                                                        <td className="adm-num">{formatPrice(order.amount)}</td>
                                                        <td><span className={`adm-pill adm-pill--${order.status.toLowerCase()}`}>{statusLabel(order.status)}</span></td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </section>

                                <section className="adm-card" aria-labelledby="approvals-title">
                                    <div className="adm-card-head">
                                        <h2 id="approvals-title">Pending approvals</h2>
                                    </div>
                                    <ul className="adm-approvals">
                                        <li><button type="button" onClick={() => { setQuoteView('pending'); goTo('quotes'); }}><span>Quote requests</span><strong>{dashboardStats?.quotes?.pending ?? 0}</strong><ArrowRight aria-hidden="true" /></button></li>
                                        <li><button type="button" onClick={() => { setCreditView('pending'); goTo('credit-requests'); }}><span>Credit requests</span><strong>{pendingCreditCount}</strong><ArrowRight aria-hidden="true" /></button></li>
                                        {pendingAccountCount > 0 && (
                                            <li><button type="button" onClick={() => { setStatusFilter('pending'); goTo('users'); }}><span>Account approvals</span><strong>{pendingAccountCount}</strong><ArrowRight aria-hidden="true" /></button></li>
                                        )}
                                    </ul>
                                    {isLoadingApprovals && <span className="adm-loading adm-loading--inline" role="status"><Loader2 className="animate-spin" aria-hidden="true" /> Updating…</span>}
                                </section>
                            </div>

                            <section className="adm-card" aria-labelledby="quick-actions-title">
                                <div className="adm-card-head"><h2 id="quick-actions-title">Quick actions</h2></div>
                                <div className="adm-quick-actions">
                                    <button type="button" className="adm-btn adm-btn--primary adm-btn--lg" onClick={() => setShowInvoiceModal(true)}><Plus aria-hidden="true" /> Create invoice</button>
                                    <button type="button" className="adm-btn adm-btn--outline adm-btn--lg" onClick={() => { goTo('users'); setShowAddUserModal(true); }}><UserPlus aria-hidden="true" /> Add user</button>
                                    <button type="button" className="adm-btn adm-btn--outline adm-btn--lg" onClick={() => goTo('reports')}><BarChart3 aria-hidden="true" /> View reports</button>
                                </div>
                            </section>
                        </>
                    )}

                    {/* Orders */}
                    {activeTab === 'orders' && (
                        <>
                            <div className="adm-page-head">
                                <h1>Orders</h1>
                                <div className="adm-page-actions">
                                    <button type="button" className="adm-btn adm-btn--primary" onClick={() => setShowInvoiceModal(true)}><Plus aria-hidden="true" /> Create invoice</button>
                                    <button type="button" className="adm-btn adm-btn--outline" onClick={fetchOrders}><RefreshCw aria-hidden="true" /> Refresh</button>
                                </div>
                            </div>

                            <div className="adm-filters">
                                <label className="adm-search">
                                    <Search aria-hidden="true" />
                                    <input type="search" placeholder="Search order or customer" aria-label="Search order or customer" value={orderSearch} onChange={e => setOrderSearch(e.target.value)} />
                                </label>
                                <span className="adm-select">
                                    <select aria-label="Filter by status" value={orderStatusFilter} onChange={e => setOrderStatusFilter(e.target.value)}>
                                        <option value="">All statuses</option>
                                        {ORDER_STATUSES.map(status => <option key={status} value={status}>{statusLabel(status)}</option>)}
                                    </select>
                                    <ChevronDown aria-hidden="true" />
                                </span>
                            </div>

                            <div className="adm-card adm-card--flush">
                                <div className="adm-table-wrap">
                                    <table className="adm-table">
                                        <thead><tr><th>Order number</th><th>Customer</th><th>Amount</th><th>Status</th><th>Date</th><th className="adm-actions-col">Actions</th></tr></thead>
                                        <tbody>
                                            {isLoadingOrders ? loadingRow(6, 'Loading orders…') : orders.length === 0 ? (
                                                <tr><td colSpan={6} className="adm-table-message">No orders yet. Orders appear here when customers place them.</td></tr>
                                            ) : filteredOrders.length === 0 ? (
                                                <tr><td colSpan={6} className="adm-table-message">No orders match your search.</td></tr>
                                            ) : filteredOrders.map(order => (
                                                <tr key={order.id}>
                                                    <td className="adm-strong">{order.orderNumber}</td>
                                                    <td>{order.user?.companyName || order.user?.name || 'Customer'}</td>
                                                    <td className="adm-num">{formatPrice(order.totalAmount)}</td>
                                                    <td><span className={`adm-pill adm-pill--${order.status.toLowerCase()}`}>{statusLabel(order.status)}</span></td>
                                                    <td className="adm-num">{formatDate(order.createdAt)}</td>
                                                    <td className="adm-actions-col">
                                                        <div className="adm-row-actions">
                                                            <button type="button" className="adm-icon-btn" onClick={() => handleViewOrder(order)} aria-label={`View order ${order.orderNumber}`} title="View details"><Eye aria-hidden="true" /></button>
                                                            <button type="button" className="adm-icon-btn" onClick={() => handleDownloadInvoice(order)} aria-label={`Download invoice for ${order.orderNumber}`} title="Download invoice"><Download aria-hidden="true" /></button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                            {!isLoadingOrders && orders.length > 0 && <p className="adm-count">{plural(filteredOrders.length, 'order')}</p>}
                        </>
                    )}

                    {/* Quotes */}
                    {activeTab === 'quotes' && (
                        <>
                            <div className="adm-page-head">
                                <h1>Quote requests</h1>
                                <div className="adm-page-actions">
                                    <button type="button" className="adm-btn adm-btn--outline" onClick={fetchQuotes}><RefreshCw aria-hidden="true" /> Refresh</button>
                                </div>
                            </div>

                            <div className="adm-toolbar">
                                <div className="adm-segmented" role="group" aria-label="Show quote requests">
                                    <button type="button" aria-pressed={quoteView === 'all'} onClick={() => setQuoteView('all')}>All requests</button>
                                    <button type="button" aria-pressed={quoteView === 'pending'} onClick={() => setQuoteView('pending')}>Pending</button>
                                </div>
                                <span className="adm-toolbar-count">{plural(visibleQuotes.length, 'request')}</span>
                            </div>

                            {isLoadingQuotes ? (
                                <div className="adm-card"><span className="adm-loading" role="status"><Loader2 className="animate-spin" aria-hidden="true" /> Loading quote requests…</span></div>
                            ) : visibleQuotes.length === 0 ? (
                                <div className="adm-empty">
                                    <span className="adm-empty-icon adm-empty-icon--tile"><FileText aria-hidden="true" /></span>
                                    <div>
                                        <h2>{quoteView === 'pending' && quotes.length > 0 ? 'No pending quote requests' : 'No quote requests yet'}</h2>
                                        <p>{quoteView === 'pending' && quotes.length > 0 ? 'Every quote request has been reviewed.' : 'Customer quote requests will appear here.'}</p>
                                        <Link to="/request-quote" target="_blank" rel="noopener noreferrer" className="adm-text-link adm-text-link--underline">View customer quote form <ArrowUpRight aria-hidden="true" /></Link>
                                    </div>
                                </div>
                            ) : (
                                <div className="adm-card adm-card--flush">
                                    <div className="adm-table-wrap">
                                        <table className="adm-table">
                                            <thead><tr><th>Quote number</th><th>Customer</th><th>Amount</th><th>Status</th><th>Date</th><th className="adm-actions-col">Actions</th></tr></thead>
                                            <tbody>
                                                {visibleQuotes.map(quote => (
                                                    <tr key={quote.id}>
                                                        <td className="adm-strong">{quote.quoteNumber}</td>
                                                        <td>{quote.user?.companyName || quote.user?.name || 'Customer'}</td>
                                                        <td className="adm-num">{quote.totalAmount ? formatPrice(quote.totalAmount) : '—'}</td>
                                                        <td><span className={`adm-pill adm-pill--${quote.status.toLowerCase()}`}>{statusLabel(quote.status)}</span></td>
                                                        <td className="adm-num">{formatDate(quote.createdAt)}</td>
                                                        <td className="adm-actions-col">
                                                            <div className="adm-row-actions">
                                                                <button type="button" className="adm-icon-btn" onClick={() => setSelectedQuote(quote)} aria-label={`View quote ${quote.quoteNumber}`} title="View details"><Eye aria-hidden="true" /></button>
                                                                {canReviewQuote(quote.status) && (
                                                                    <>
                                                                        <button type="button" className="adm-icon-btn adm-icon-btn--approve" onClick={() => handleApproveQuote(quote.id)} aria-label={`Approve quote ${quote.quoteNumber}`} title="Approve"><Check aria-hidden="true" /></button>
                                                                        <button type="button" className="adm-icon-btn adm-icon-btn--reject" onClick={() => handleRejectQuote(quote.id)} aria-label={`Reject quote ${quote.quoteNumber}`} title="Reject"><X aria-hidden="true" /></button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    {/* Credit requests */}
                    {activeTab === 'credit-requests' && (
                        <>
                            <div className="adm-page-head">
                                <h1>Credit requests</h1>
                                <div className="adm-page-actions">
                                    <button type="button" className="adm-btn adm-btn--outline" onClick={creditView === 'pending' ? fetchCreditRequests : fetchCreditHistory}><RefreshCw aria-hidden="true" /> Refresh</button>
                                </div>
                            </div>

                            <div className="adm-tabs">
                                <div className="adm-tab-list" role="group" aria-label="Credit request view">
                                    <button type="button" aria-pressed={creditView === 'pending'} onClick={() => setCreditView('pending')}>Pending</button>
                                    <button type="button" aria-pressed={creditView === 'history'} onClick={() => setCreditView('history')}>History</button>
                                </div>
                                <span className="adm-tabs-count">{creditRequests.length} pending</span>
                            </div>

                            {(creditView === 'pending' ? isLoadingCreditRequests : isLoadingCreditHistory) ? (
                                <div className="adm-card"><span className="adm-loading" role="status"><Loader2 className="animate-spin" aria-hidden="true" /> Loading requests…</span></div>
                            ) : (creditView === 'pending' ? creditRequests : creditHistory).length === 0 ? (
                                <div className="adm-empty">
                                    <span className="adm-empty-icon"><CircleCheck aria-hidden="true" /></span>
                                    <div>
                                        <h2>{creditView === 'pending' ? 'No pending credit requests' : 'No reviewed requests yet'}</h2>
                                        <p>{creditView === 'pending' ? 'Dealer credit limit requests will appear here for review.' : 'Approved and rejected credit requests will be listed here.'}</p>
                                        {creditView === 'pending' && <button type="button" className="adm-text-link adm-text-link--underline" onClick={() => setCreditView('history')}>View request history <ArrowRight aria-hidden="true" /></button>}
                                    </div>
                                </div>
                            ) : (
                                <div className="adm-card adm-card--flush">
                                    <div className="adm-table-wrap">
                                        <table className="adm-table">
                                            <thead><tr><th>Date</th><th>Dealer</th><th>Current limit</th><th>Requested limit</th><th>Increase</th><th>Notes</th><th>Status</th>{creditView === 'pending' && <th className="adm-actions-col">Actions</th>}</tr></thead>
                                            <tbody>
                                                {(creditView === 'pending' ? creditRequests : creditHistory).map(req => (
                                                    <tr key={req.id}>
                                                        <td className="adm-num">{formatDate(req.createdAt)}</td>
                                                        <td><span className="adm-cell-title">{req.user?.companyName || req.user?.name}</span>{req.user?.companyName && <span className="adm-cell-sub">{req.user?.name}</span>}</td>
                                                        <td className="adm-num">{formatPrice(req.currentLimit || 0)}</td>
                                                        <td className="adm-num adm-strong">{formatPrice(req.amount || 0)}</td>
                                                        <td className="adm-num adm-positive">+{formatPrice(req.requestedIncrease || 0)}</td>
                                                        <td className="adm-notes" title={req.notes}>{req.notes || '—'}</td>
                                                        <td><span className={`adm-pill adm-pill--${req.status.toLowerCase()}`}>{statusLabel(req.status)}</span></td>
                                                        {creditView === 'pending' && (
                                                            <td className="adm-actions-col">
                                                                <div className="adm-row-actions">
                                                                    <button type="button" className="adm-icon-btn adm-icon-btn--approve" onClick={() => handleApproveCredit(req)} aria-label="Approve request" title="Approve"><Check aria-hidden="true" /></button>
                                                                    <button type="button" className="adm-icon-btn adm-icon-btn--reject" onClick={() => handleRejectCredit(req)} aria-label="Reject request" title="Reject"><X aria-hidden="true" /></button>
                                                                </div>
                                                            </td>
                                                        )}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            )}
                        </>
                    )}

                    {/* Users */}
                    {activeTab === 'users' && (
                        <>
                            <div className="adm-page-head">
                                <div className="adm-title-group">
                                    <h1>Users</h1>
                                    <span className="adm-title-count">{plural(usersList.length, 'user')}</span>
                                </div>
                                <div className="adm-page-actions">
                                    <button type="button" className="adm-btn adm-btn--primary" onClick={() => setShowAddUserModal(true)}><Plus aria-hidden="true" /> Add user</button>
                                </div>
                            </div>

                            <div className="adm-card adm-filters adm-filters--card">
                                <label className="adm-search">
                                    <Search aria-hidden="true" />
                                    <input type="search" placeholder="Search name or email" aria-label="Search name or email" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                                </label>
                                <span className="adm-select">
                                    <select aria-label="Filter by role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
                                        <option value="">All roles</option>
                                        <option value="ADMIN">Admin</option>
                                        <option value="DEALER">Dealer</option>
                                        <option value="B2B_CUSTOMER">B2B customer</option>
                                        <option value="RETAIL_CUSTOMER">Retail customer</option>
                                    </select>
                                    <ChevronDown aria-hidden="true" />
                                </span>
                                <span className="adm-select">
                                    <select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                                        <option value="">All statuses</option>
                                        <option value="active">Active</option>
                                        <option value="pending">Pending</option>
                                        <option value="suspended">Suspended</option>
                                    </select>
                                    <ChevronDown aria-hidden="true" />
                                </span>
                            </div>

                            <div className="adm-card adm-card--flush">
                                <div className="adm-table-wrap">
                                    <table className="adm-table">
                                        <thead><tr><th>User</th><th>Company</th><th>Role</th><th>Status</th><th className="adm-actions-col">Actions</th></tr></thead>
                                        <tbody>
                                            {filteredUsers.length === 0 ? (
                                                <tr><td colSpan={5} className="adm-table-message">{usersList.length === 0 ? 'No users yet.' : 'No users match these filters.'}</td></tr>
                                            ) : filteredUsers.map(u => (
                                                <tr key={u.id}>
                                                    <td><span className="adm-cell-title">{u.name}</span><span className="adm-cell-sub">{u.email}</span></td>
                                                    <td>{u.companyName || '—'}</td>
                                                    <td><span className={`adm-role ${u.role === 'ADMIN' ? 'adm-role--admin' : ''}`}>{roleLabel(u.role)}</span></td>
                                                    <td><span className={`adm-pill adm-pill--dot adm-pill--${u.status}`}>{u.status}</span></td>
                                                    <td className="adm-actions-col">
                                                        <div className="adm-row-actions">
                                                            <button type="button" className="adm-icon-btn adm-icon-btn--plain" onClick={() => handleViewUser(u)} aria-label={`View ${u.name}`} title="View user"><Eye aria-hidden="true" /></button>
                                                            <div className="adm-menu">
                                                                <button type="button" className="adm-icon-btn adm-icon-btn--plain" aria-haspopup="menu" aria-expanded={openUserMenu?.id === u.id} aria-label={`More actions for ${u.name}`} onClick={(e) => { e.stopPropagation(); toggleUserMenu(u.id, e.currentTarget); }}><EllipsisVertical aria-hidden="true" /></button>
                                                                {openUserMenu && openUserMenu.id === u.id && (
                                                                    <div className="adm-menu-list" role="menu" style={{ top: openUserMenu.top, bottom: openUserMenu.bottom, right: openUserMenu.right }} onClick={e => e.stopPropagation()}>
                                                                        {u.status === 'pending' && <button type="button" role="menuitem" onClick={() => { setOpenUserMenu(null); handleApproveUser(u.id); }}><UserCheck aria-hidden="true" /> Approve account</button>}
                                                                        {u.status !== 'suspended' && u.id !== user?.id && <button type="button" role="menuitem" onClick={() => { setOpenUserMenu(null); handleRejectUser(u.id); }}><Ban aria-hidden="true" /> Suspend account</button>}
                                                                        {u.id !== user?.id && <button type="button" role="menuitem" className="adm-menu-danger" onClick={() => { setOpenUserMenu(null); handleDeleteUser(u.id); }}><Trash2 aria-hidden="true" /> Delete user</button>}
                                                                        {u.id === user?.id && <span className="adm-menu-note">This is your account</span>}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </>
                    )}

                    {/* Products */}
                    {activeTab === 'products' && (
                        <>
                            <div className="adm-page-head">
                                <h1>Products</h1>
                                <div className="adm-page-actions">
                                    <Link to="/catalog" target="_blank" rel="noopener noreferrer" className="adm-btn adm-btn--outline">View catalogue <ArrowUpRight aria-hidden="true" /></Link>
                                </div>
                            </div>
                            <div className="adm-empty">
                                <span className="adm-empty-icon adm-empty-icon--tile"><Package aria-hidden="true" /></span>
                                <div>
                                    <h2>Products are managed in the catalogue</h2>
                                    <p>Browse and filter every Durian and Rockstar laminate from the storefront catalogue.</p>
                                    <Link to="/catalog" target="_blank" rel="noopener noreferrer" className="adm-text-link adm-text-link--underline">Browse catalogue <ArrowUpRight aria-hidden="true" /></Link>
                                </div>
                            </div>
                        </>
                    )}

                    {/* Reports */}
                    {activeTab === 'reports' && (
                        <>
                            <div className="adm-page-head"><h1>Analytics &amp; reports</h1></div>
                            <dl className="adm-stats">
                                <div><dt>Total revenue</dt><dd>{formatPrice(dashboardStats?.revenue?.total || 0)}</dd></div>
                                <div><dt>Total orders</dt><dd>{dashboardStats?.orders?.total ?? 0}</dd></div>
                                <div><dt>Pending orders</dt><dd>{dashboardStats?.orders?.pending ?? 0}</dd></div>
                                <div><dt>Pending quotes</dt><dd>{dashboardStats?.quotes?.pending ?? 0}</dd></div>
                            </dl>
                            <section className="adm-card" aria-labelledby="order-status-title">
                                <div className="adm-card-head"><h2 id="order-status-title">Order status</h2></div>
                                <div className="adm-table-wrap">
                                    <table className="adm-table adm-table--compact">
                                        <thead><tr><th>Status</th><th className="adm-count-col">Orders</th></tr></thead>
                                        <tbody>
                                            {!orderStatusCounts ? loadingRow(2, 'Loading…') : ORDER_STATUSES.filter(s => s === 'PENDING' || orderStatusCounts[s] > 0).map(status => (
                                                <tr key={status}><td>{statusLabel(status)}</td><td className="adm-count-col adm-num">{orderStatusCounts[status]}</td></tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </section>
                            <p className="adm-footnote">Detailed exports are not available yet.</p>
                        </>
                    )}

                    {/* Notifications */}
                    {activeTab === 'notifications' && (
                        <>
                            <div className="adm-page-head">
                                <h1>Notifications</h1>
                                <div className="adm-page-actions">
                                    <button type="button" className="adm-btn adm-btn--outline" onClick={handleMarkAllNotificationsRead} disabled={!notifications.some(n => !n.isRead)}><CheckCheck aria-hidden="true" /> Mark all as read</button>
                                </div>
                            </div>
                            {isLoadingNotifications ? (
                                <div className="adm-card"><span className="adm-loading" role="status"><Loader2 className="animate-spin" aria-hidden="true" /> Loading notifications…</span></div>
                            ) : notifications.length === 0 ? (
                                <div className="adm-empty">
                                    <span className="adm-empty-icon"><Bell aria-hidden="true" /></span>
                                    <div>
                                        <h2>You’re all caught up</h2>
                                        <p>New orders, quotes and account updates will appear here.</p>
                                    </div>
                                </div>
                            ) : notificationDays.map(day => (
                                <section key={day.key} className="adm-notice-day" aria-label={day.label}>
                                    <h2>{day.label}</h2>
                                    <ul>
                                        {day.groups.map(group => {
                                            const latest = group.items[0];
                                            const expanded = expandedNotifications.includes(group.key);
                                            const unread = group.items.some(n => !n.isRead);
                                            const Icon = notificationIcon(latest.type);
                                            return (
                                                <li key={group.key} className={`adm-notice ${unread ? 'is-unread' : ''}`}>
                                                    <div className="adm-notice-row">
                                                        <span className="adm-notice-dot" aria-label={unread ? 'Unread' : undefined} />
                                                        <span className="adm-notice-icon"><Icon aria-hidden="true" /></span>
                                                        <span className="adm-notice-copy">
                                                            <strong>{latest.title}</strong>
                                                            <span>{group.items.length > 1 ? notificationReference(latest) || latest.message : latest.message}</span>
                                                        </span>
                                                        <time className="adm-notice-time" dateTime={latest.createdAt}>{formatTime(latest.createdAt)}</time>
                                                        {group.items.length > 1 ? (
                                                            <button type="button" className="adm-notice-toggle" aria-expanded={expanded} onClick={() => setExpandedNotifications(prev => expanded ? prev.filter(k => k !== group.key) : [...prev, group.key])}>
                                                                {group.items.length} updates <ChevronDown aria-hidden="true" />
                                                            </button>
                                                        ) : <span className="adm-notice-toggle" aria-hidden="true" />}
                                                    </div>
                                                    {expanded && (
                                                        <ol className="adm-notice-updates">
                                                            {group.items.map(n => (
                                                                <li key={n.id}>
                                                                    <span><strong>{n.title}</strong> {n.message}</span>
                                                                    <time dateTime={n.createdAt}>{formatTime(n.createdAt)}</time>
                                                                </li>
                                                            ))}
                                                        </ol>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </section>
                            ))}
                        </>
                    )}

                    {/* Settings */}
                    {activeTab === 'settings' && (
                        <>
                            <div className="adm-page-head"><h1>Settings</h1></div>
                            <div className="adm-settings-grid">
                                <section className="adm-card" aria-labelledby="account-settings-title">
                                    <div className="adm-card-head"><h2 id="account-settings-title">Account settings</h2></div>
                                    <div className="adm-form-stack">
                                        <label className="adm-field adm-field--caps">Admin name<input type="text" value={adminProfileForm.name} onChange={(e) => setAdminProfileForm({ ...adminProfileForm, name: e.target.value })} placeholder="Enter your name" autoComplete="name" /></label>
                                        <label className="adm-field adm-field--caps">Phone number<input type="tel" value={adminProfileForm.phone} onChange={(e) => setAdminProfileForm({ ...adminProfileForm, phone: e.target.value })} placeholder="Enter phone number" autoComplete="tel" /></label>
                                        <label className="adm-field adm-field--caps">Email address<span className="adm-locked"><input type="email" value={user?.email || ''} readOnly aria-describedby="locked-note" /><Lock aria-hidden="true" /></span></label>
                                        <label className="adm-field adm-field--caps">Role<span className="adm-locked"><input type="text" value="Administrator" readOnly aria-describedby="locked-note" /><Lock aria-hidden="true" /></span></label>
                                        <p id="locked-note" className="adm-sr-only">This field can’t be changed here.</p>
                                    </div>
                                </section>
                                <section className="adm-card" aria-labelledby="preferences-title">
                                    <div className="adm-card-head"><h2 id="preferences-title">Preferences</h2></div>
                                    <div className="adm-form-stack">
                                        <label className="adm-field adm-field--caps">Notifications
                                            <span className="adm-select"><select defaultValue="all"><option value="all">All notifications</option><option value="important">Important only</option><option value="none">None</option></select><ChevronDown aria-hidden="true" /></span>
                                        </label>
                                        <label className="adm-field adm-field--caps">Currency
                                            <span className="adm-select"><select defaultValue="inr"><option value="inr">₹ INR</option><option value="usd">$ USD</option></select><ChevronDown aria-hidden="true" /></span>
                                        </label>
                                        <label className="adm-field adm-field--caps">Date format
                                            <span className="adm-select"><select defaultValue="dd-mm-yyyy"><option value="dd-mm-yyyy">DD-MM-YYYY</option><option value="mm-dd-yyyy">MM-DD-YYYY</option></select><ChevronDown aria-hidden="true" /></span>
                                        </label>
                                    </div>
                                </section>
                            </div>
                            <div className="adm-card adm-save-bar">
                                <button type="button" className="adm-btn adm-btn--primary adm-btn--lg" onClick={handleSaveAdminProfile} disabled={isSavingProfile}>
                                    {isSavingProfile ? <><Loader2 className="animate-spin" aria-hidden="true" /> Saving…</> : 'Save changes'}
                                </button>
                            </div>
                        </>
                    )}
                </main>
            </div>
        </div>
    );
};

// ---------- Shared labels and formatting ----------
const ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PROCESSING', 'INVOICED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'REFUNDED'];
const PENDING_QUOTE_STATUSES = ['PENDING', 'REQUESTED', 'UNDER_REVIEW'];
const canReviewQuote = (status: string) => status === 'PENDING' || status === 'REQUESTED';

const TAB_TITLES: Record<string, string> = {
    overview: 'Dashboard',
    orders: 'Orders',
    quotes: 'Quotes',
    'credit-requests': 'Credit requests',
    users: 'Users',
    products: 'Products',
    reports: 'Analytics & reports',
    notifications: 'Notifications',
    settings: 'Settings',
};

function statusLabel(status: string) {
    const text = status.replace(/_/g, ' ').toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function roleLabel(role: string) {
    return role === 'B2B_CUSTOMER' ? 'B2B customer' : role === 'RETAIL_CUSTOMER' ? 'Retail customer' : statusLabel(role);
}

function plural(count: number, word: string) {
    return `${count} ${word}${count === 1 ? '' : 's'}`;
}

// DD-MM-YYYY, matching the admin date format
function formatDate(value: string) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
}

function formatTime(value: string) {
    return new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase();
}

// What a notification is about: used to group related updates and as the row's second line
function notificationGroupKey(n: Notification) {
    const data = n.data || {};
    return String(data.orderNumber || data.quoteNumber || data.userId || n.id);
}

function notificationReference(n: Notification) {
    const data = n.data || {};
    if (typeof data.orderNumber === 'string') return data.orderNumber;
    if (typeof data.quoteNumber === 'string') return data.quoteNumber;
    return '';
}

function notificationIcon(type: string) {
    if (type === 'NEW_ORDER' || type === 'ORDER_STATUS_UPDATE' || type === 'SHIPMENT_UPDATE') return ShoppingCart;
    if (type === 'NEW_QUOTE' || type === 'QUOTE_STATUS_UPDATE') return FileText;
    if (type === 'USER_REGISTERED') return UserPlus;
    if (type === 'PAYMENT_RECEIVED' || type === 'PAYMENT_FAILED') return IndianRupee;
    return Bell;
}

export default AdminDashboard;
