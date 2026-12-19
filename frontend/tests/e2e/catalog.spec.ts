import { expect, test } from '@playwright/test';
import { mockGattaniInventory } from '../fixtures/gattani-products';

const walnut = 'American Walnut Classic';
const filterDialog = 'Filter laminates';

test.beforeEach(async ({ page }) => mockGattaniInventory(page));

test('Laminates opens with the sample banner, toolbar, and orderable finishes', async ({ page }) => {
    for (const viewport of [{ width: 1586, height: 992 }, { width: 1440, height: 900 }]) {
        await page.setViewportSize(viewport);
        await page.goto('/catalog');
        await expect(page.getByRole('heading', { name: 'Explore laminates' })).toBeVisible();
        const hero = page.locator('.catalog-hero img');
        await expect.poll(() => hero.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
        await expect(page.getByText('8 laminates', { exact: true })).toBeVisible();
        const cards = page.getByRole('region', { name: 'Laminate results' }).getByRole('article');
        for (const [index, name] of [walnut, 'Nordic Oak Natural', 'Pure White Gloss'].entries()) {
            const card = cards.nth(index);
            await expect(card.getByRole('heading', { name })).toBeVisible();
            await expect(card.getByRole('button', { name: 'Add to cart' })).toBeInViewport({ ratio: .95 });
        }
    }
    const card = page.getByRole('article').first();
    await card.getByRole('button', { name: 'Add to cart' }).click();
    await card.getByRole('link', { name: 'View cart' }).click();
    await expect(page.getByRole('heading', { name: walnut })).toBeVisible();
    await expect(page.getByText('1 finish · 10 sheets')).toBeVisible();
});

test('drawer stages changes, dismisses without applying, and writes shareable multi-select filters', async ({ page }) => {
    await page.goto('/catalog');
    const filters = page.getByRole('button', { name: /^Filters/ });
    const dialog = page.getByRole('dialog', { name: filterDialog });
    const brand = dialog.getByRole('checkbox', { name: 'Gattani Laminates' });
    await filters.click();
    await brand.check();
    await expect(page.getByText('8 laminates', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/catalog$/);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(filters).toBeFocused();
    await filters.click();
    await expect(brand).not.toBeChecked();
    await brand.check();
    await dialog.getByRole('button', { name: 'Matte', exact: true }).click();
    await dialog.getByRole('button', { name: 'Glossy', exact: true }).click();
    await dialog.getByRole('button', { name: 'Apply filters' }).click();
    await expect(filters).toBeFocused();
    await expect(page).toHaveURL(/brand=gattani&finish=matte&finish=glossy/);
    await page.reload();
    await expect(page.getByText('4 laminates', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bronze Metallic' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tropical Teak' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Fire Shield FR' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove Glossy filter', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Bronze Metallic' })).toHaveCount(0);
    await filters.click();
    await dialog.getByRole('button', { name: 'Clear all' }).click();
    await expect(dialog.getByRole('button', { name: 'Matte' })).toHaveAttribute('aria-pressed', 'false');
    await dialog.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByText('8 laminates', { exact: true })).toBeVisible();
});

test('laminate search and sort work with application and mood; quote-only products keep their prefill', async ({ page }) => {
    await page.goto('/catalog');
    const search = page.getByRole('searchbox', { name: 'Search laminates' });
    await search.fill('gat');
    const sort = page.getByRole('combobox', { name: 'Sort by' });
    await sort.selectOption('price-low');
    await expect(page.getByRole('article').first().getByRole('heading')).toHaveText('Tropical Teak');
    const filters = page.getByRole('button', { name: /^Filters/ });
    const dialog = page.getByRole('dialog', { name: filterDialog });
    await filters.click();
    await dialog.getByLabel('Application').selectOption('fire-retardant');
    await dialog.getByLabel('Mood').selectOption('warm');
    await dialog.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByRole('heading', { name: 'No matching laminates listed' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove Warm & Inviting filter' }).click();
    await expect(search).toHaveValue('gat');
    await expect(sort).toHaveValue('price-low');
    const product = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Fire Shield FR' }) });
    await expect(product.getByText('Price on request')).toBeVisible();
    await expect(product.getByText('Min. 20 sheets')).toBeVisible();
    await product.getByRole('link', { name: 'Get a quote' }).click();
    await expect(page.getByRole('checkbox', { name: 'Gattani' })).toBeChecked();
    await expect(page.getByLabel('Products or finishes')).toHaveValue('Fire Shield FR (GAT-FR-001)');
});

test('narrow catalogue and drawer fit the viewport and retain linked texture filters', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 600 });
    await page.goto('/catalog?brand=gattani&texture=woodgrains');
    await expect(page.getByRole('heading', { name: 'Woodgrains' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.getByRole('button', { name: /^Filters/ }).click();
    const dialog = page.getByRole('dialog', { name: filterDialog });
    const apply = dialog.getByRole('button', { name: 'Apply filters' });
    await expect(apply).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('checkbox', { name: 'Gattani Laminates' })).toBeChecked();
    await dialog.getByRole('button', { name: 'Remove Woodgrains filter' }).click();
    await apply.click();
    await expect(page.getByRole('heading', { name: 'Explore laminates' })).toBeVisible();
    await expect(page.getByText('8 laminates', { exact: true })).toBeVisible();
    expect(new URL(page.url()).searchParams.getAll('brand')).toEqual(['gattani']);
    expect(new URL(page.url()).searchParams.has('texture')).toBe(false);
});
