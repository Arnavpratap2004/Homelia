import type { ExpandableCardItem } from '../components/ui/ExpandableCards';
import type { Product } from './products';
import { editorialImage } from './storefront';

export const rockstarShopPath = '/catalog?brand=rockstar';
export const rockstarQuotePath = '/request-quote?brand=rockstar';
export const rockstarLiteRequestPath = '/contact?topic=catalogue&catalogue=rockstar-lite#send-message';
export const rockstarImage = (name: string) => editorialImage(`rockstar/${name}`);

const collections = [
    ['urban', 'Urban Collection', 'City-inspired designs', /urban|concrete|industrial/i],
    ['nature', 'Nature Series', 'Organic textures', /wood|grain|teak|oak|walnut/i],
    ['metallics', 'Metallics', 'Brushed and reflective finishes', /metallic|brushed|bronze/i],
    ['stone', 'Stone Finish', 'Natural stone looks', /stone|concrete|slate|marble|granite|travertine/i],
    ['fabric', 'Fabric Textures', 'Woven surface patterns', /fabric|linen|woven|textile/i],
] as const;

export const rockstarCollections = collections.map(([id, title, description, match]) => ({
    id, title, description, matches: (product: Product) => match.test(`${product.texture} ${product.name}`),
}));

const books = [
    ['color-rush', 'Color Rush', 'Bold hues and colour-led designs.', 'ROCKSTAR-COLOR-RUSH.pdf'],
    ['good-look', 'Good Look', 'Refined patterns for contemporary interiors.', 'ROCKSTAR-GOOD-LOOK-LINK.pdf'],
    ['rockstar-lite', 'Rockstar Lite', 'Lightweight laminate finishes.', null],
    ['rockstar-door', 'Rockstar Door', 'Surfaces designed for doors.', 'ROCKSTAR-DOOR.pdf'],
] as const;

export const rockstarCatalogues: (ExpandableCardItem & { hasPdf: boolean })[] = books.map(([id, title, description, file]) => ({
    id, title, description, hasPdf: !!file,
    thumbnail: rockstarImage(`book-${id}`),
    previewCover: file ? rockstarImage(`cover-${id}`) : undefined,
    ctaText: file ? 'Preview PDF' : 'Request catalogue',
    ctaLink: file ? `/catalogues/rockstar-catalogue/${file}` : rockstarLiteRequestPath,
}));
