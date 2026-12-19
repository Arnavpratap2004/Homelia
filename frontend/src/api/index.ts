// API Configuration and Helper Functions

// Use environment variable for production, fallback to localhost for development
// const API_BASE_URL = 'https://homelia-backend-b81ca6eb78ba.herokuapp.com/api';
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

// Token management
export function getToken(): string | null {
    return localStorage.getItem('token');
}

export function getRefreshToken(): string | null {
    return localStorage.getItem('refreshToken');
}

export function setTokens(accessToken: string, refreshToken: string): void {
    localStorage.setItem('token', accessToken);
    localStorage.setItem('refreshToken', refreshToken);
}

export function clearTokens(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
}

// Aliases for AuthContext
export const setToken = (token: string) => localStorage.setItem('token', token);
export const setRefreshToken = (token: string) => localStorage.setItem('refreshToken', token);
export const removeTokens = clearTokens;

export function getUser(): User | null {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
}

export function setUser(user: User): void {
    localStorage.setItem('user', JSON.stringify(user));
}

// Types
export interface User {
    id: string;
    email: string;
    phone: string;
    name: string;
    role: 'ADMIN' | 'DEALER' | 'B2B_CUSTOMER' | 'RETAIL_CUSTOMER';
    companyName: string | null;
    gstNumber: string | null;
    isVerified: boolean;
    billingAddress?: any;
    shippingAddress?: any;
    creditLimit?: number;
}

export interface AuthResponse {
    success: boolean;
    message?: string;
    data?: {
        user: User;
        tokens: {
            accessToken: string;
            refreshToken: string;
        };
    };
    errors?: Array<{ field: string; message: string }>;
}

export interface ApiResponse<T> {
    success: boolean;
    message?: string;
    data?: T;
    pagination?: { hasNext: boolean };
    errors?: Array<{ field: string; message: string }>;
}

/** Fired when the session can't be renewed, so the app can sign the user out everywhere */
export const SESSION_EXPIRED_EVENT = 'homelia:session-expired';
/** Fired on an explicit sign-out so per-person data (cart, saved items) is cleared on shared devices */
export const SIGNED_OUT_EVENT = 'homelia:signed-out';

/** Error from the API, with the HTTP status so callers can tell "signed out" from "failed" */
export class ApiRequestError extends Error {
    status: number;
    constructor(message: string, status: number) {
        super(message);
        this.name = 'ApiRequestError';
        this.status = status;
    }
}

// Requests that must not trigger a token refresh (they create or end the session themselves)
const NO_REFRESH = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

// One refresh at a time: requests that fail together all wait on the same renewal
let refreshing: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
    if (refreshing) return refreshing;
    const refreshToken = getRefreshToken();
    if (!refreshToken) return Promise.resolve(false);

    refreshing = fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
    })
        .then(async response => {
            const body = await response.json().catch(() => null);
            if (!response.ok || !body?.success || !body.data?.accessToken) return false;
            setTokens(body.data.accessToken, body.data.refreshToken);
            return true;
        })
        .catch(() => false)
        .finally(() => { refreshing = null; });

    return refreshing;
}

async function send(endpoint: string, options: RequestInit): Promise<Response> {
    const token = getToken();
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
        return await fetch(`${API_BASE_URL}${endpoint}`, { ...options, headers });
    } catch {
        throw new ApiRequestError('Couldn’t reach Homelia. Check your connection and try again.', 0);
    }
}

// API Request helper
async function apiRequest<T>(
    endpoint: string,
    options: RequestInit = {}
): Promise<ApiResponse<T>> {
    const path = endpoint.split('?')[0];
    let response = await send(endpoint, options);

    // An expired access token is renewed once with the refresh token, then the request is retried
    if (response.status === 401 && getToken() && !NO_REFRESH.includes(path)) {
        if (await refreshSession()) {
            response = await send(endpoint, options);
        } else {
            clearTokens();
            window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
            throw new ApiRequestError('Your session has ended. Please sign in again.', 401);
        }
    }

    // Error pages from proxies or the host aren't JSON; report the status instead of a parse error
    const data = await response.json().catch(() => null);

    if (!response.ok || !data) {
        throw new ApiRequestError(data?.message || `Request failed (${response.status}). Please try again.`, response.status);
    }

    return data;
}

// Auth API
export const authApi = {
    async login(email: string, password: string, role: string = 'RETAIL_CUSTOMER'): Promise<AuthResponse> {
        const endpoint = '/auth/login';

        const response = await apiRequest<AuthResponse['data']>(endpoint, {
            method: 'POST',
            body: JSON.stringify({ email, password, role }),
        });

        if (response.success && response.data) {
            setTokens(response.data.tokens.accessToken, response.data.tokens.refreshToken);
            setUser(response.data.user);
        }

        return response as AuthResponse;
    },

    async register(data: {
        email: string;
        phone: string;
        password: string;
        name: string;
        companyName?: string;
        gstNumber?: string;
        panNumber?: string;
        firmName?: string;
        role?: string;
    }): Promise<AuthResponse> {
        const endpoint = '/auth/register';

        const response = await apiRequest<AuthResponse['data']>(endpoint, {
            method: 'POST',
            body: JSON.stringify(data),
        });

        if (response.success && response.data) {
            setTokens(response.data.tokens.accessToken, response.data.tokens.refreshToken);
            setUser(response.data.user);
        }

        return response as AuthResponse;
    },

    async logout(): Promise<void> {
        try {
            await apiRequest('/auth/logout', { method: 'POST' });
        } finally {
            clearTokens();
        }
    },

    async getProfile(): Promise<ApiResponse<User>> {
        return apiRequest<User>('/auth/me');
    },

    async updateProfile(data: {
        name?: string;
        phone?: string;
        companyName?: string;
        gstNumber?: string;
    }): Promise<ApiResponse<User>> {
        const response = await apiRequest<User>('/auth/profile', {
            method: 'PUT',
            body: JSON.stringify(data),
        });

        // Update local storage with new user data
        if (response.success && response.data) {
            const currentUser = getUser();
            if (currentUser) {
                setUser({ ...currentUser, ...response.data });
            }
        }

        return response;
    },

    isLoggedIn(): boolean {
        return !!getToken();
    },
};

// Products API
export const productsApi = {
    async list(params?: {
        page?: number;
        limit?: number;
        brand?: string;
        category?: string;
        search?: string;
        featured?: boolean;
    }): Promise<ApiResponse<unknown>> {
        const searchParams = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined) searchParams.append(key, String(value));
            });
        }
        const query = searchParams.toString();
        return apiRequest(`/products${query ? `?${query}` : ''}`);
    },

    async getById(id: string): Promise<ApiResponse<unknown>> {
        return apiRequest(`/products/${id}`);
    },

    async getFeatured(): Promise<ApiResponse<unknown>> {
        return apiRequest('/products/featured');
    },

    async getBestsellers(): Promise<ApiResponse<unknown>> {
        return apiRequest('/products/bestsellers');
    },
};

// Orders API
export const ordersApi = {
    async create(data: {
        items: Array<{ productId: string; quantity: number }>;
        shippingAddress: Record<string, unknown>;
        billingAddress: Record<string, unknown>;
        notes?: string;
    }): Promise<ApiResponse<unknown>> {
        return apiRequest('/orders', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },

    async list(params?: {
        page?: number;
        limit?: number;
        status?: string;
        paymentStatus?: string;
    }): Promise<ApiResponse<unknown>> {
        const searchParams = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined) searchParams.append(key, String(value));
            });
        }
        const query = searchParams.toString();
        // Use /orders for shared list (accessible to both user and admin)
        return apiRequest(`/orders${query ? `?${query}` : ''}`);
    },

    async getById(id: string): Promise<ApiResponse<unknown>> {
        return apiRequest(`/orders/${id}`);
    },

    async updateStatus(id: string, status: string, adminNotes?: string): Promise<ApiResponse<unknown>> {
        return apiRequest(`/admin/orders/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status, adminNotes }),
        });
    },

    async cancel(id: string): Promise<ApiResponse<unknown>> {
        return apiRequest(`/orders/${id}/cancel`, {
            method: 'PATCH',
        });
    },
};

// Quotes API
export const quotesApi = {
    async create(data: {
        items: Array<{ productId: string; requestedQty: number; notes?: string }>;
        notes?: string;
    }): Promise<ApiResponse<unknown>> {
        return apiRequest('/quotes', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },

    async list(params?: {
        page?: number;
        limit?: number;
        status?: string;
    }): Promise<ApiResponse<unknown>> {
        const searchParams = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined) searchParams.append(key, String(value));
            });
        }
        const query = searchParams.toString();
        // Use /quotes for shared list (accessible to both user and admin)
        return apiRequest(`/quotes${query ? `?${query}` : ''}`);
    },

    async getById(id: string): Promise<ApiResponse<unknown>> {
        return apiRequest(`/quotes/${id}`);
    },

    async approve(id: string): Promise<ApiResponse<unknown>> {
        return apiRequest(`/admin/quotes/${id}/approve`, {
            method: 'PATCH',
        });
    },

    async reject(id: string, reason: string): Promise<ApiResponse<unknown>> {
        return apiRequest(`/admin/quotes/${id}/reject`, {
            method: 'PATCH',
            body: JSON.stringify({ reason }),
        });
    },

    async convertToOrder(id: string, data: {
        shippingAddress: any;
        billingAddress: any;
    }): Promise<ApiResponse<unknown>> {
        return apiRequest(`/quotes/${id}/convert`, {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },
};

// Credit API
export const creditApi = {
    async request(amount: number, notes?: string): Promise<ApiResponse<unknown>> {
        return apiRequest('/credit/request', {
            method: 'POST',
            body: JSON.stringify({ amount, notes }),
        });
    },

    async getMyRequests(): Promise<ApiResponse<unknown>> {
        return apiRequest('/credit/my-requests');
    },

    // Admin
    async getAllRequests(status?: string): Promise<ApiResponse<unknown>> {
        const query = status ? `?status=${status}` : '';
        return apiRequest(`/credit/admin/requests${query}`);
    },

    async respond(id: string, status: 'APPROVED' | 'REJECTED', adminNotes?: string): Promise<ApiResponse<unknown>> {
        return apiRequest(`/credit/admin/requests/${id}/respond`, {
            method: 'PATCH',
            body: JSON.stringify({ status, adminNotes }),
        });
    },
};


// Invoices API
export const invoicesApi = {
    async list(params?: {
        page?: number;
        limit?: number;
    }): Promise<ApiResponse<unknown>> {
        const searchParams = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined) searchParams.append(key, String(value));
            });
        }
        const query = searchParams.toString();
        return apiRequest(`/invoices/my-invoices${query ? `?${query}` : ''}`);
    },

    async getById(id: string): Promise<ApiResponse<unknown>> {
        return apiRequest(`/invoices/${encodeURIComponent(id)}`);
    },

    // Admin: invoices already issued for an order, and issuing its tax invoice
    async forOrder(orderId: string): Promise<ApiResponse<unknown>> {
        return apiRequest(`/invoices/order/${encodeURIComponent(orderId)}`);
    },

    async generate(orderId: string): Promise<ApiResponse<any>> {
        return apiRequest(`/invoices/generate/${encodeURIComponent(orderId)}`, { method: 'POST' });
    },

    async createManual(data: any): Promise<ApiResponse<unknown>> {
        return apiRequest('/invoices/manual', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },
};

// Users API (Admin only)
export const usersApi = {
    async list(params?: {
        page?: number;
        limit?: number;
        role?: string;
        isVerified?: boolean | string;
        isActive?: boolean | string;
        search?: string;
    }): Promise<ApiResponse<User[]>> {
        const searchParams = new URLSearchParams();
        if (params) {
            Object.entries(params).forEach(([key, value]) => {
                if (value !== undefined && value !== '') searchParams.append(key, String(value));
            });
        }
        const query = searchParams.toString();
        return apiRequest(`/admin/users${query ? `?${query}` : ''}`);
    },

    async verify(id: string): Promise<ApiResponse<User>> {
        return apiRequest(`/admin/users/${id}/verify`, {
            method: 'PATCH',
        });
    },

    async updateStatus(id: string, isActive: boolean): Promise<ApiResponse<User>> {
        return apiRequest(`/admin/users/${id}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ isActive }),
        });
    },


    async updateRole(id: string, role: string): Promise<ApiResponse<User>> {
        return apiRequest(`/admin/users/${id}/role`, {
            method: 'PATCH',
            body: JSON.stringify({ role }),
        });
    },

    async delete(id: string): Promise<ApiResponse<void>> {
        return apiRequest(`/admin/users/${encodeURIComponent(id)}/status`, {
            method: 'DELETE',
        });
    },

    async create(data: {
        email: string;
        phone: string;
        password: string;
        name: string;
        role: string;
        companyName?: string;
    }): Promise<ApiResponse<User>> {
        return apiRequest('/admin/users', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },
};

// Notifications API
export const notificationsApi = {
    async list(params?: { limit?: number }): Promise<ApiResponse<any[]>> {
        const query = params?.limit ? `?limit=${params.limit}` : '';
        return apiRequest(`/notifications${query}`);
    },

    async getUnreadCount(): Promise<ApiResponse<{ count: number }>> {
        return apiRequest('/notifications/unread-count');
    },

    async markAsRead(id: string): Promise<ApiResponse<void>> {
        return apiRequest(`/notifications/${id}/read`, {
            method: 'PATCH'
        });
    },

    async markAllAsRead(): Promise<ApiResponse<void>> {
        return apiRequest('/notifications/read-all', {
            method: 'PATCH'
        });
    }
};

// Admin Dashboard stats API
export const adminApi = {
    async getDashboardStats(): Promise<ApiResponse<{
        orders: { total: number; pending: number; today: number };
        quotes: { pending: number };
        payments: { pending: number };
        inventory: { lowStock: number };
        revenue: { total: number };
        notifications: { unread: number };
    }>> {
        return apiRequest('/admin/dashboard');
    },
};


export default {
    auth: authApi,
    products: productsApi,
    orders: ordersApi,
    quotes: quotesApi,
    invoices: invoicesApi,
    users: usersApi,
    admin: adminApi,
    notifications: notificationsApi,
};


