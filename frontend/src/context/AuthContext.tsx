import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authApi, User, setToken, setRefreshToken, clearTokens, ApiRequestError, SESSION_EXPIRED_EVENT, SIGNED_OUT_EVENT } from '../api';

// Types
export type UserRole = 'ADMIN' | 'DEALER' | 'B2B_CUSTOMER' | 'RETAIL' | 'RETAIL_CUSTOMER';

interface AuthContextType {
    user: User | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    login: (email: string, password: string, role: string) => Promise<{ success: boolean; error?: string; user?: User }>;
    register: (data: RegisterData) => Promise<{ success: boolean; error?: string }>;
    logout: () => Promise<void>;
    refreshUser: () => Promise<void>;
    getRole: () => UserRole | null;
    isAdmin: () => boolean;
    isDealer: () => boolean;
    isB2B: () => boolean;
}

interface RegisterData {
    email: string;
    password: string;
    name: string;
    phone?: string;
    companyName?: string;
    role?: UserRole;
    gstNumber?: string;
    firmName?: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper to safely get user from localStorage
const getStoredUser = (): User | null => {
    try {
        const token = localStorage.getItem('token');
        const storedUser = localStorage.getItem('user');
        if (token && storedUser) {
            return JSON.parse(storedUser);
        }
    } catch {
        // A corrupted entry is treated as signed out
    }
    return null;
};

// Provider Component
export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    // The stored user renders the header straight away; protected pages wait for the server check below
    const [user, setUser] = useState<User | null>(getStoredUser);
    const [isLoading, setIsLoading] = useState(() => !!getStoredUser());

    // Confirm the stored session with the server, so an edited or stale localStorage entry
    // (role, verification, credit limit) is replaced by the real account before protected pages render
    useEffect(() => {
        let cancelled = false;
        if (!getStoredUser()) return;
        authApi.getProfile()
            .then(response => {
                if (cancelled || !response.success || !response.data) return;
                localStorage.setItem('user', JSON.stringify(response.data));
                setUser(response.data);
            })
            .catch(error => {
                // Signed out by the server: clear it. Offline or server down: keep the stored session.
                if (!cancelled && error instanceof ApiRequestError && (error.status === 401 || error.status === 403)) {
                    clearTokens();
                    setUser(null);
                }
            })
            .finally(() => { if (!cancelled) setIsLoading(false); });
        return () => { cancelled = true; };
    }, []);

    // A request elsewhere found the session could not be renewed
    useEffect(() => {
        const expire = () => setUser(null);
        window.addEventListener(SESSION_EXPIRED_EVENT, expire);
        return () => window.removeEventListener(SESSION_EXPIRED_EVENT, expire);
    }, []);

    // Login function
    const login = async (email: string, password: string, role: string = 'RETAIL_CUSTOMER'): Promise<{ success: boolean; error?: string; user?: User }> => {
        try {
            const response = await authApi.login(email, password, role);

            if (response.success && response.data) {
                const userData = response.data.user;
                // Store tokens and user
                setToken(response.data.tokens.accessToken);
                setRefreshToken(response.data.tokens.refreshToken);
                localStorage.setItem('user', JSON.stringify(userData));
                // Update React state
                setUser(userData);
                return { success: true, user: userData };
            }

            return { success: false, error: response.message || 'Login failed' };
        } catch (error) {
            // Propagate the specific error message from the backend (e.g. "Access Denied")
            const errorMessage = error instanceof Error ? error.message : 'An error occurred during login';
            return { success: false, error: errorMessage };
        }
    };

    // Register function
    const register = async (data: RegisterData): Promise<{ success: boolean; error?: string }> => {
        try {
            const response = await authApi.register({
                email: data.email,
                password: data.password,
                name: data.name,
                phone: data.phone || '',
                companyName: data.companyName,
                role: data.role,
                gstNumber: data.gstNumber,
                firmName: data.firmName,
            });

            if (response.success && response.data) {
                const userData = response.data.user;
                setToken(response.data.tokens.accessToken);
                setRefreshToken(response.data.tokens.refreshToken);
                localStorage.setItem('user', JSON.stringify(userData));
                setUser(userData);
                return { success: true };
            }

            return { success: false, error: response.message || 'Registration failed' };
        } catch (error) {
            // Extract specific error message from backend response
            if (error instanceof Error) {
                const message = error.message;
                // Check for common duplicate entry errors
                if (message.toLowerCase().includes('phone') && message.toLowerCase().includes('already')) {
                    return { success: false, error: 'An account with this phone number already exists' };
                }
                if (message.toLowerCase().includes('email') && message.toLowerCase().includes('already')) {
                    return { success: false, error: 'An account with this email already exists' };
                }
                // Return the original error message if it's descriptive
                if (message && message !== 'API request failed') {
                    return { success: false, error: message };
                }
            }
            return { success: false, error: 'An error occurred during registration' };
        }
    };

    // Logout function
    const logout = async () => {
        try {
            await authApi.logout();
        } catch {
            // The local session is cleared below even if the server can't be reached
        }
        clearTokens();
        setUser(null);
        window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
    };

    // Refresh user from API (fetches fresh data including creditLimit)
    const refreshUser = async () => {
        try {
            const response = await authApi.getProfile();
            if (response.success && response.data) {
                const freshUser = response.data as User;
                localStorage.setItem('user', JSON.stringify(freshUser));
                setUser(freshUser);
            }
        } catch {
            // Keep the current user if the server can't be reached; an ended session is handled by the API client
            setUser(getStoredUser());
        }
    };

    // Role helpers
    const getRole = (): UserRole | null => {
        return user?.role as UserRole || null;
    };

    const isAdmin = (): boolean => {
        return user?.role === 'ADMIN';
    };

    const isDealer = (): boolean => {
        return user?.role === 'DEALER';
    };

    const isB2B = (): boolean => {
        return user?.role === 'B2B_CUSTOMER';
    };

    const value: AuthContextType = {
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        refreshUser,
        getRole,
        isAdmin,
        isDealer,
        isB2B,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

// Hook to use auth context
export const useAuth = (): AuthContextType => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};

export default AuthContext;
