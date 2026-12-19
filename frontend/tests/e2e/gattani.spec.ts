import { expect, test } from '@playwright/test';
import { sitemapXml } from '../../src/data/seo';

const brandPath = '/brands/gattani';
const retired = { id: '11111111-1111-4111-8111-111111111111', name: 'Retired Walnut', productCode: 'LEGACY-001', brand: 'DURIAN' };
const active = { id: '22222222-2222-4222-8222-222222222222', name: 'Test Walnut', productCode: 'GAT-001', brand: 'GATTANI' };

test('Gattani is the only public brand and replaces old URLs in the sitemap', async ({ page }) => {
    await page.route('**/api/products?*', route => route.fulfill({ json: { success: true, data: [] } }));
    await page.goto('/');
    const feature = page.getByRole('region', { name: 'Gattani Laminates' });
    await expect(feature.getByText('Featured Brand')).toBeVisible();
    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await nav.getByRole('button', { name: 'Brands' }).click();
    await expect(nav.getByRole('link', { name: 'Gattani Laminates' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Durian|Rockstar/i })).toHaveCount(0);
    await feature.getByRole('link', { name: 'Explore Gattani' }).click();
    await expect(page).toHaveURL(new RegExp(`${brandPath}$`));
    await expect(page).toHaveTitle(/Gattani Laminates in Patna/);
    const sitemap = sitemapXml();
    expect(sitemap).toContain(brandPath);
    expect(sitemap).not.toMatch(/durian|rockstar/i);
    for (const path of ['/brands/durian', '/brands/rockstar']) {
        await page.goto(path);
        await expect(page).toHaveURL(new RegExp(`${brandPath}$`));
    }
});

test('retired logos and PDFs are not served by the storefront', async ({ request }) => {
    for (const url of ['/durian-logo.png', '/rockstar-logo.png', '/catalogues/durian-catalogue/DURIAN-EXPORT.pdf', '/catalogues/rockstar-catalogue/ROCKSTAR-DOOR.pdf']) {
        expect((await request.get(url)).status()).toBe(404);
    }
    expect((await request.get('/editorial/gattani/kitchen-hero.webp')).ok()).toBe(true);
});

test('mobile brand page loads its galleries and links to catalogue and quote forms', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${brandPath}#gattani-catalogue`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Gattani\s*Laminates/);
    await expect(page.getByRole('heading', { name: 'Find your finish.' })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expect(page.locator('.gattani-application-grid figure')).toHaveCount(3);
    await expect.poll(() => page.locator('.gattani-hero img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await page.getByRole('link', { name: 'Request latest laminate catalogue' }).click();
    await expect(page.locator('select[name=subject]')).toHaveValue('Catalogue Request');
    await expect(page.getByLabel('Message *', { exact: true })).toHaveValue(/Gattani Laminates/);
    await page.getByRole('link', { name: 'Gattani catalogue library' }).click();
    await page.getByRole('link', { name: 'Request a Gattani Quote' }).click();
    await expect(page.getByRole('checkbox', { name: 'Gattani' })).toBeChecked();
});

test('public product browsing ignores retired products, including direct links', async ({ page }) => {
    await page.route('**/api/products?*', route => {
        expect(new URL(route.request().url()).searchParams.get('brand')).toBe('GATTANI');
        return route.fulfill({ json: { success: true, data: [retired, active] } });
    });
    await page.route(`**/api/products/${retired.id}`, route => route.fulfill({ json: { success: true, data: retired } }));
    await page.goto('/catalog');
    await expect(page.getByRole('heading', { name: active.name })).toBeVisible();
    await expect(page.getByRole('heading', { name: retired.name })).toHaveCount(0);
    await page.goto(`/product/${retired.id}`);
    await expect(page.getByRole('heading', { name: 'Laminate not found' })).toBeVisible();
});

test('finish previews still lead to enquiries before inventory is uploaded', async ({ page }) => {
    await page.route('**/api/products?*', route => route.fulfill({ json: { success: true, data: [] } }));
    await page.goto(brandPath);
    await page.getByRole('link', { name: /olive gloss laminate.*Gloss/i }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Gloss' })).toBeVisible();
    await page.getByRole('link', { name: 'Request a Gattani quote' }).click();
    await expect(page.getByLabel('Products or finishes')).toHaveValue('Gloss');
    await page.goto('/sample-order');
    await page.getByRole('link', { name: 'Request Gattani samples' }).click();
    await expect(page.locator('select[name=subject]')).toHaveValue('Sample Request');
});
