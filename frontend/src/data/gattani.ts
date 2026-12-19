export const gattani = {
    id: 'gattani',
    apiBrand: 'GATTANI',
    name: 'Gattani Laminates',
    path: '/brands/gattani',
    tagline: 'Texture for everyday spaces.',
} as const;

export const gattaniCataloguePath = `${gattani.path}#gattani-catalogue`;
export const gattaniQuotePath = `/request-quote?brand=${gattani.id}`;
export const gattaniImage = (name: string) => `/editorial/gattani/${name}.webp`;

export const gattaniFinishes = [
    { id: 'woodgrains', name: 'Woodgrains', alt: 'Two warm walnut woodgrain laminate sheets', size: [485, 261], query: 'texture=woodgrains' },
    { id: 'matte', name: 'Matte', alt: 'Olive and cream matte laminate sheets', size: [476, 261], query: 'finish=matte' },
    { id: 'gloss', name: 'Gloss', alt: 'Olive gloss laminate reflecting window light', size: [485, 261], query: 'finish=glossy&finish=high-gloss' },
] as const;

type GattaniFinish = (typeof gattaniFinishes)[number];

export const gattaniFinishPath = (finish: GattaniFinish) => `/catalog?${finish.query}`;

export const gattaniApplications = [
    { id: 'kitchen', name: 'Kitchen Cabinetry', alt: 'Olive upper cabinets and walnut base cabinets in a sunlit kitchen', width: 315 },
    { id: 'wardrobe', name: 'Wardrobes', alt: 'Full-height walnut wardrobes with slim brass handles', width: 316 },
    { id: 'wall-panels', name: 'Wall Panels & Furniture', alt: 'Walnut wall panels above a stone console', width: 316 },
] as const;
