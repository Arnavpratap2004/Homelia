import type { ExpandableCardItem } from '../components/ui/ExpandableCards';
import type { Product } from './products';

export const durianShopPath = '/catalog?brand=durian';
export const durianQuotePath = '/request-quote?brand=durian';
export const durianImage = (name: string) => `/editorial/durian/${name}.webp`;

export const durianCollections: { id: string; title: string; matches: (product: Product) => boolean }[] = [
    { id: 'woodgrains', title: 'Woodgrains', matches: product => /wood|grain|oak|walnut|teak/i.test(`${product.texture} ${product.name}`) },
    { id: 'abstracts', title: 'Abstracts', matches: product => /abstract|stone|slate|marble|concrete|fabric|pattern/i.test(`${product.texture} ${product.name}`) },
    { id: 'solids', title: 'Solids', matches: product => /solid|plain|uni[ -]?colou?r/i.test(product.texture) },
    { id: 'high-gloss', title: 'High Gloss', matches: product => product.finish === 'high-gloss' || /high[ -]?gloss/i.test(product.name) },
    { id: 'exterior', title: 'Exterior Grade', matches: product => product.category === 'exterior' },
    { id: 'compact', title: 'Compact', matches: product => product.category === 'compact' },
];

const books = [
    ['export', 'Durian Export', 'Contemporary finishes for export projects.', 'DURIAN-EXPORT.pdf'],
    ['ecgl', 'ECGL', 'Exterior-grade compact laminates.', 'ECGL.pdf'],
    ['espania', 'Espania Liner', 'Spanish-inspired patterns and textures.', 'ESPANIA-LINER.pdf'],
    ['endeavour', 'Endeavour', 'Bold patterns for modern interiors.', 'Endeavour.pdf'],
    ['impressions', 'Impressions', 'Expressive textures and statement finishes.', 'IMPRESSIONS.pdf'],
    ['italia', 'Italia', 'Refined patterns inspired by Italian design.', 'Italia.pdf'],
    ['lamdoor', 'Lamdoor 2024', 'Contemporary laminate finishes for doors.', 'LAMDOOR_2024.pdf'],
    ['romania', 'Romania', 'Warm wood tones with Eastern European influences.', 'ROMANIA.pdf'],
    ['figurwoodz', 'Figurwoodz', 'Natural woodgrain patterns and textures.', 'figurwoodz.pdf'],
] as const;

export const durianCatalogues: ExpandableCardItem[] = books.map(([id, title, description, file]) => ({
    id,
    title,
    description,
    thumbnail: durianImage(`book-${id}`),
    previewCover: durianImage(`cover-${id}`),
    ctaText: 'Preview catalogue',
    ctaLink: `/catalogues/durian-catalogue/${file}`,
}));
