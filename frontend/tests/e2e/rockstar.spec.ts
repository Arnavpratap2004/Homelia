import { expect, test } from '@playwright/test';

const route = '/brands/rockstar';
const concreteId = '22222222-2222-4222-8222-222222222221';
const bronze = 'Bronze Metallic';

test.beforeEach(async ({ page }) => {
    await page.route('**/api/products?*', request => request.abort());
});

test('Rockstar desktop opening fits the hero, stats and section navigation', async ({ page }) => {
    for (const viewport of [{ width: 1586, height: 992 }, { width: 1440, height: 900 }]) {
        await page.setViewportSize(viewport);
        await page.goto(route);
        await expect(page.getByRole('heading', { name: 'Rockstar Laminates' })).toBeVisible();
        const hero = page.locator('.rs-hero-media img');
        await expect.poll(() => hero.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
        await expect(page.getByRole('region', { name: 'Rockstar at a glance' })).toBeInViewport({ ratio: .98 });
        await expect(page.getByRole('navigation', { name: 'Rockstar sections' })).toBeInViewport({ ratio: .98 });
        await expect(page.getByRole('link', { name: /Urban Concrete Grey.*Textured concrete/ })).toHaveAttribute('href', `/product/${concreteId}`);
    }
    await page.getByRole('link', { name: 'Explore finishes' }).click();
    await expect(page).toHaveURL(/#rockstar-collections$/);
    const nav = page.getByRole('navigation', { name: 'Rockstar sections' });
    await expect(nav.getByRole('link', { name: 'Collections', exact: true })).toHaveAttribute('aria-current', 'location');
    await expect(page.getByRole('heading', { name: 'Explore by collection' })).toBeInViewport();
});

test('Rockstar collections narrow the shop and featured finishes still save and add the minimum', async ({ page }) => {
    await page.goto(`${route}#rockstar-collections`);
    await page.getByRole('link', { name: /Metallics Brushed/ }).click();
    await expect(page).toHaveURL(/brand=rockstar&rockstarCollection=metallics/);
    await expect(page.getByRole('heading', { name: 'Rockstar Metallics' })).toBeVisible();
    await expect(page.getByRole('heading', { name: bronze })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tropical Teak' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Remove Metallics filter' }).click();
    await expect(page.getByRole('heading', { name: 'Tropical Teak' })).toBeVisible();

    await page.goto(`${route}#rockstar-featured`);
    const featured = page.getByRole('region', { name: 'Featured from Rockstar' });
    await expect(featured.getByRole('article')).toHaveCount(4);
    const product = featured.getByRole('article').filter({ has: page.getByRole('heading', { name: bronze }) });
    await product.getByRole('button', { name: `Save ${bronze}` }).click();
    await expect(product.getByRole('button', { name: `Save ${bronze}` })).toHaveAttribute('aria-pressed', 'true');
    await product.getByRole('button', { name: 'Add to cart' }).click();
    await product.getByRole('link', { name: 'View cart' }).click();
    await expect(page.getByRole('heading', { name: bronze })).toBeVisible();
    await expect(page.getByText('1 finish · 10 sheets')).toBeVisible();
    await page.getByRole('link', { name: 'View saved finishes' }).click();
    await expect(page.getByRole('heading', { name: bronze })).toBeVisible();
});

test('Rockstar shelf opens real PDFs and routes Lite to a prefilled catalogue request', async ({ page }) => {
    await page.goto(`${route}#rockstar-catalogues`);
    const shelf = page.getByRole('region', { name: 'Rockstar catalogues' });
    await expect(shelf.getByRole('article')).toHaveCount(4);
    const color = shelf.getByRole('link', { name: 'Preview Color Rush catalogue' });
    await color.click();
    const dialog = page.getByRole('dialog', { name: 'Color Rush catalogue preview' });
    await expect(dialog.locator('.cv-page-wrapper canvas').first()).toBeVisible({ timeout: 20000 });
    await expect(dialog.getByRole('link', { name: /Download/ })).toHaveAttribute('href', /ROCKSTAR-COLOR-RUSH\.pdf$/);
    await dialog.getByRole('button', { name: 'Switch catalogue' }).click();
    await dialog.getByRole('button', { name: 'Rockstar Door' }).click();
    const door = page.getByRole('dialog', { name: 'Rockstar Door catalogue preview' });
    await expect(door.locator('.cv-page-wrapper canvas').first()).toBeVisible({ timeout: 20000 });
    await expect(door.getByRole('link', { name: /Download/ })).toHaveAttribute('href', /ROCKSTAR-DOOR\.pdf$/);
    await page.keyboard.press('Escape');
    await expect(door).toHaveCount(0);
    await expect(color).toBeFocused();
    await expect(shelf.getByRole('link', { name: 'Preview Good Look catalogue' })).toHaveAttribute('href', /ROCKSTAR-GOOD-LOOK-LINK\.pdf$/);
    await shelf.getByRole('link', { name: 'Request Rockstar Lite catalogue' }).click();
    await expect(page.getByRole('combobox', { name: 'Subject' })).toHaveValue('Catalogue Request');
    await expect(page.locator('textarea[name=message]')).toHaveValue(/Please send me the Rockstar Lite catalogue/);
});

test('320px Rockstar layouts fit the screen and project pricing keeps the brand prefill', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(route);
    await expect(page.getByRole('heading', { name: 'Rockstar Laminates' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const nav = page.getByRole('navigation', { name: 'Rockstar sections' });
    await nav.getByRole('link', { name: 'Project pricing' }).click();
    const pricing = page.getByRole('region', { name: 'Request a Rockstar quote' });
    await expect(pricing.getByRole('heading')).toBeInViewport();
    await expect(nav.getByRole('link', { name: 'Project pricing' })).toHaveAttribute('aria-current', 'location');
    await pricing.getByRole('link', { name: 'Request a Rockstar quote' }).click();
    await expect(page).toHaveURL(/\/request-quote\?brand=rockstar$/);
    await expect(page.getByRole('checkbox', { name: 'Rockstar' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Durian' })).not.toBeChecked();
});
