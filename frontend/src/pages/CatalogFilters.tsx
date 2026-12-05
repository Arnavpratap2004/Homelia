import { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import { brands, categories } from '../data/products';
import { moods } from '../data/storefront';

export const catalogFinishes = [
    { value: 'matte', label: 'Matte' }, { value: 'suede', label: 'Suede' }, { value: 'high-gloss', label: 'High-gloss' },
    { value: 'textured', label: 'Textured' }, { value: 'silk', label: 'Silk' }, { value: 'glossy', label: 'Glossy' },
    { value: 'metallic', label: 'Metallic' },
];
export const catalogBrandName = (brand: string) => brand === 'durian' ? 'Durian' : 'Rockstar';

export interface CatalogFilterState {
    category: string;
    brands: string[];
    finishes: string[];
    mood: string;
    texture: string;
    durianCollection: string;
    rockstarCollection: string;
}

const clearFilters: CatalogFilterState = { category: '', brands: [], finishes: [], mood: '', texture: '', durianCollection: '', rockstarCollection: '' };
const toggle = (values: string[], value: string) => values.includes(value) ? values.filter(item => item !== value) : [...values, value];

export default function CatalogFilters({ current, linkedFilters, showMetallic, onClose, onApply }: {
    current: CatalogFilterState;
    linkedFilters: { key: 'texture' | 'durianCollection' | 'rockstarCollection'; label: string }[];
    showMetallic: boolean;
    onClose: () => void;
    onApply: (draft: CatalogFilterState) => void;
}) {
    const [draft, setDraft] = useState(current);
    const ref = useRef<HTMLDialogElement>(null);

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        const opener = document.activeElement;
        const previousOverflow = document.body.style.overflow;
        dialog.showModal();
        document.body.style.overflow = 'hidden';
        return () => {
            dialog.close();
            document.body.style.overflow = previousOverflow;
            if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
        };
    }, []);

    const linked = linkedFilters.filter(filter => draft[filter.key] && (filter.key === 'texture' || (
        draft.brands.length === 1 && filter.key === `${draft.brands[0]}Collection`
    )));

    return (
        <dialog ref={ref} className="catalog-filter-dialog" aria-labelledby="catalog-filter-title"
            onCancel={event => { event.preventDefault(); onClose(); }}
            onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
            <form className="catalog-filter-panel" onSubmit={event => { event.preventDefault(); onApply(draft); }}>
                <header className="catalog-filter-head">
                    <h2 id="catalog-filter-title">Filter laminates</h2>
                    <button type="button" className="catalog-filter-close" onClick={onClose} aria-label="Close filters"><X size={27} strokeWidth={1.55} aria-hidden="true" /></button>
                </header>
                <div className="catalog-filter-fields">
                    <div className="catalog-facet">
                        <label className="catalog-facet-title" htmlFor="catalog-filter-application">Application</label>
                        <div className="catalog-select">
                            <select id="catalog-filter-application" value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value })}>
                                <option value="">All applications</option>
                                {categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                            </select>
                            <ChevronDown size={20} aria-hidden="true" />
                        </div>
                    </div>
                    <div className="catalog-facet" role="group" aria-labelledby="catalog-filter-brand">
                        <h3 className="catalog-facet-title" id="catalog-filter-brand">Brand</h3>
                        <div className="catalog-brand-options">{brands.map(brand => (
                            <label key={brand.id}><input type="checkbox" checked={draft.brands.includes(brand.id)} onChange={() => setDraft(previous => ({ ...previous, brands: toggle(previous.brands, brand.id) }))} />{catalogBrandName(brand.id)}</label>
                        ))}</div>
                    </div>
                    <div className="catalog-facet" role="group" aria-labelledby="catalog-filter-finish">
                        <h3 className="catalog-facet-title" id="catalog-filter-finish">Finish</h3>
                        <div className="catalog-finish-options">{catalogFinishes.filter(finish => showMetallic || finish.value !== 'metallic').map(finish => (
                            <button key={finish.value} type="button" aria-pressed={draft.finishes.includes(finish.value)}
                                onClick={() => setDraft(previous => ({ ...previous, finishes: toggle(previous.finishes, finish.value) }))}>{finish.label}</button>
                        ))}</div>
                    </div>
                    <div className="catalog-facet">
                        <label className="catalog-facet-title" htmlFor="catalog-filter-mood">Mood</label>
                        <div className="catalog-select">
                            <select id="catalog-filter-mood" value={draft.mood} onChange={event => setDraft({ ...draft, mood: event.target.value })}>
                                <option value="">All moods</option>
                                {moods.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
                            </select>
                            <ChevronDown size={20} aria-hidden="true" />
                        </div>
                    </div>
                    {linked.length > 0 && <div className="catalog-facet" role="group" aria-label="Linked filters">
                        <h3 className="catalog-facet-title">From your browsing</h3>
                        <div className="catalog-chips">{linked.map(filter => (
                            <button type="button" key={filter.key} onClick={() => setDraft(previous => ({ ...previous, [filter.key]: '' }))}
                                aria-label={`Remove ${filter.label} filter`}>{filter.label}<X size={15} aria-hidden="true" /></button>
                        ))}</div>
                    </div>}
                </div>
                <footer className="catalog-filter-foot">
                    <button className="catalog-filter-clear" type="button" onClick={() => setDraft(clearFilters)}>Clear all</button>
                    <button className="catalog-filter-apply" type="submit">Apply filters</button>
                </footer>
            </form>
        </dialog>
    );
}
