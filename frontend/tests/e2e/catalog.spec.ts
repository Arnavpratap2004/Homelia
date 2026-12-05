import { expect, test } from '@playwright/test';

const walnut = 'American Walnut Classic';
const filterDialog = 'Filter laminates';

test.beforeEach(async ({ page }) => {
    await page.route('**/api/products?*', route => route.abort());
});

test('Laminates opens with the sample banner, toolbar, and the first three orderable finishes', async ({ page }) => {
    for (const viewport of [{ width: 1586, height: 992 }, { width: 1440, height: 900 }]) {
        await page.setViewportSize(viewport);
        await page.goto('/catalog');
        await expect(page.getByRole('heading', { name: 'Explore laminates' })).toBeVisible();
        const hero = page.locator('.catalog-hero img');
        await expect.poll(() => hero.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
        await expect(page.getByText('12 laminates', { exact: true })).toBeVisible();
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
    await filters.click();
    await dialog.getByRole('checkbox', { name: 'Rockstar' }).check();
    await expect(page.getByText('12 laminates', { exact: true })).toBeVisible();
    await expect(page).toHaveURL(/\/catalog$/);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(filters).toBeFocused();
    await filters.click();
    await expect(dialog.getByRole('checkbox', { name: 'Rockstar' })).not.toBeChecked();
    await dialog.getByRole('checkbox', { name: 'Rockstar' }).check();
    await dialog.getByRole('button', { name: 'Matte', exact: true }).click();
    await dialog.getByRole('button', { name: 'Glossy', exact: true }).click();
    await dialog.getByRole('button', { name: 'Apply filters' }).click();
    await expect(filters).toBeFocused();
    await expect(page).toHaveURL(/brand=rockstar&finish=matte&finish=glossy/);
    await page.reload();
    await expect(page.getByText('3 laminates', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bronze Metallic' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tropical Teak' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Fire Shield FR' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove Glossy filter', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Bronze Metallic' })).toHaveCount(0);
    await filters.click();
    await dialog.getByRole('button', { name: 'Clear all' }).click();
    await expect(dialog.getByRole('button', { name: 'Matte' })).toHaveAttribute('aria-pressed', 'false');
    await dialog.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByText('12 laminates', { exact: true })).toBeVisible();
});

test('laminate search and sort work with application and mood; quote-only products keep their prefill', async ({ page }) => {
    await page.goto('/catalog');
    const search = page.getByRole('searchbox', { name: 'Search laminates' });
    await search.fill('roc');
    const sort = page.getByRole('combobox', { name: 'Sort by' });
    await sort.selectOption('price-low');
    await expect(page.getByRole('article').first().getByRole('heading')).toHaveText('Tropical Teak');
    const filters = page.getByRole('button', { name: /^Filters/ });
    const dialog = page.getByRole('dialog', { name: filterDialog });
    await filters.click();
    await dialog.getByLabel('Application').selectOption('fire-retardant');
    await dialog.getByLabel('Mood').selectOption('warm');
    await dialog.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByRole('heading', { name: 'No matching laminates' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove Warm & Inviting filter' }).click();
    await expect(search).toHaveValue('roc');
    await expect(sort).toHaveValue('price-low');
    const product = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Fire Shield FR' }) });
    await expect(product.getByText('Price on request')).toBeVisible();
    await expect(product.getByText('Min. 20 sheets')).toBeVisible();
    await product.getByRole('link', { name: 'Get a quote' }).click();
    await expect(page.getByRole('checkbox', { name: 'Rockstar' })).toBeChecked();
    await expect(page.getByLabel('Products or finishes')).toHaveValue('Fire Shield FR (ROC-FR-001)');
});

test('narrow catalogue and drawer fit the viewport while brand collection links retain their filters', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 600 });
    await page.goto('/catalog?brand=rockstar&rockstarCollection=metallics');
    await expect(page.getByRole('heading', { name: 'Rockstar Metallics' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.getByRole('button', { name: /^Filters/ }).click();
    const dialog = page.getByRole('dialog', { name: filterDialog });
    const apply = dialog.getByRole('button', { name: 'Apply filters' });
    await expect(apply).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('checkbox', { name: 'Rockstar' })).toBeChecked();
    await dialog.getByRole('checkbox', { name: 'Durian' }).check();
    await expect(dialog.getByRole('button', { name: 'Remove Metallics filter' })).toHaveCount(0);
    await apply.click();
    await expect(page.getByRole('heading', { name: 'Explore laminates' })).toBeVisible();
    await expect(page.getByText('12 laminates', { exact: true })).toBeVisible();
    expect(new URL(page.url()).searchParams.getAll('brand')).toEqual(['rockstar', 'durian']);
    expect(new URL(page.url()).searchParams.has('rockstarCollection')).toBe(false);
});
