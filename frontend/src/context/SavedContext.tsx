import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Product } from '../data/products';
import { storefrontProducts } from '../data/storefront';
import { SIGNED_OUT_EVENT } from '../api';

const storageKey = 'homeliaSaved';
const SavedContext = createContext<{ saved: Product[]; toggleSaved: (product: Product) => void } | null>(null);

export function SavedProvider({ children }: { children: ReactNode }) {
    const [saved, setSaved] = useState<Product[]>(() => {
        try { return storefrontProducts(JSON.parse(localStorage.getItem(storageKey) || '[]')); }
        catch { return []; }
    });

    useEffect(() => {
        try { localStorage.setItem(storageKey, JSON.stringify(saved)); }
        catch { /* Saving still works for this session if storage is disabled. */ }
    }, [saved]);

    useEffect(() => {
        const reset = () => setSaved([]);
        window.addEventListener(SIGNED_OUT_EVENT, reset);
        return () => window.removeEventListener(SIGNED_OUT_EVENT, reset);
    }, []);

    const toggleSaved = (product: Product) => setSaved(current => current.some(item => item.id === product.id)
        ? current.filter(item => item.id !== product.id)
        : [...current, product]);

    return <SavedContext.Provider value={{ saved, toggleSaved }}>{children}</SavedContext.Provider>;
}

export function useSaved() {
    const value = useContext(SavedContext);
    if (!value) throw new Error('useSaved must be used within SavedProvider');
    return value;
}
