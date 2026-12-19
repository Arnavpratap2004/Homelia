import type { Page } from '@playwright/test';

// Mock inventory for storefront flows. The public site does not ship these SKUs.
const examples = [
    { name: 'American Walnut Classic', productCode: 'GAT-WG-001', texture: 'Woodgrain', price: 2450, applications: ['wardrobe', 'furniture'] },
    { name: 'Nordic Oak Natural', productCode: 'GAT-WG-002', texture: 'Woodgrain', price: 2680, finish: 'SUEDE' },
    { name: 'Pure White Gloss', productCode: 'GAT-HG-001', texture: 'Solid', finish: 'HIGH_GLOSS' },
    { name: 'Charcoal Slate', productCode: 'GAT-ST-001', texture: 'Stone', price: 2890, finish: 'TEXTURED' },
    { name: 'Bronze Metallic', productCode: 'GAT-BR-001', texture: 'Metallic', finish: 'GLOSSY' },
    { name: 'Tropical Teak', productCode: 'GAT-WG-003', texture: 'Woodgrain', price: 2000 },
    { name: 'Fire Shield FR', productCode: 'GAT-FR-001', texture: 'Solid', category: 'FIRE_RETARDANT', isPriceOnRequest: true, moq: 20 },
    { name: 'Exterior Teak', productCode: 'GAT-EX-001', texture: 'Woodgrain', category: 'EXTERIOR', finish: 'TEXTURED', isPriceOnRequest: true },
];

const products = examples.map((example, index) => ({
    id: `11111111-1111-4111-8111-11111111111${index + 1}`,
    brand: 'GATTANI', category: 'DECORATIVE', finish: 'MATTE', moq: 10, price: 3200, stockQuantity: 60,
    isFeatured: index < 3,
    ...example,
}));

export async function mockGattaniInventory(page: Page) {
    await page.route('**/api/products?*', route => route.fulfill({ json: { success: true, data: products } }));
    for (const product of products) {
        await page.route(`**/api/products/${product.id}`, route => route.fulfill({ json: { success: true, data: product } }));
    }
}