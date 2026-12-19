import { expect, test } from '@playwright/test';
import { mockGattaniInventory } from '../fixtures/gattani-products';

const walnut = 'American Walnut Classic';
const oak = 'Nordic Oak Natural';
const slate = 'Charcoal Slate';
const wishlist = '/catalog?saved=1';

test.beforeEach(async ({ page }) => mockGattaniInventory(page));

test('empty cart matches the desktop composition and offers working texture and wishlist shortcuts', async ({ page }) => {
    await page.setViewportSize({ width: 1586, height: 992 });
    await page.goto('/cart');
    await expect(page.getByRole('heading', { name: 'Your cart is empty.' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Cart', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('.store-trust')).toBeInViewport({ ratio: .98 });
    await expect.poll(() => page.locator('.basket-empty-photo img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    const finishes = page.getByRole('region', { name: 'Shop by finish' });
    await finishes.getByRole('link', { name: 'Solids' }).click();
    await expect(page).toHaveURL(/texture=solids$/);
    await expect(page.getByRole('heading', { name: 'Pure White Gloss' })).toBeVisible();
    await expect(page.getByRole('heading', { name: walnut })).toHaveCount(0);
    await page.goBack();
    await page.getByRole('link', { name: 'View saved finishes' }).click();
    await expect(page).toHaveURL(/\/catalog\?saved=1$/);
    await expect(page.getByRole('heading', { name: 'No saved finishes yet.' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Wishlist', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('saved finishes can be searched, filtered, sorted and removed without affecting the catalogue', async ({ page }) => {
    await page.goto('/catalog');
    for (const name of [walnut, oak, slate]) await page.getByRole('button', { name: `Save ${name}`, exact: true }).click();
    await page.getByRole('link', { name: 'Wishlist (3)' }).click();
    const cards = page.locator('.wishlist-card');
    await expect(cards.getByRole('heading')).toHaveText([slate, oak, walnut]);
    await expect(page.getByText('3 saved', { exact: true })).toBeVisible();
    await page.getByRole('combobox', { name: 'Sort by' }).selectOption('price-low');
    await expect(cards.getByRole('heading')).toHaveText([walnut, oak, slate]);
    await page.getByRole('searchbox', { name: 'Search saved finishes' }).fill('gat-wg-002');
    await expect(cards.getByRole('heading')).toHaveText([oak]);
    await page.getByRole('searchbox', { name: 'Search saved finishes' }).fill('not-a-finish');
    await expect(page.getByRole('heading', { name: 'No matching saved finishes' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear search and filters' }).click();
    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    await page.getByRole('combobox', { name: 'Texture', exact: true }).selectOption('stone');
    await expect(cards.getByRole('heading')).toHaveText([slate]);
    await page.getByRole('button', { name: `Remove ${slate} from wishlist` }).click();
    await expect(page.getByRole('heading', { name: 'No matching saved finishes' })).toBeVisible();
    await page.getByRole('button', { name: 'Clear search and filters' }).click();
    await page.reload();
    await expect(cards.getByRole('heading')).toHaveText([walnut, oak]);
});

test('mobile wishlist starter and minimum-order cart are usable at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(wishlist);
    await expect(page.getByRole('heading', { name: 'Explore Gattani finishes' })).toBeVisible();
    await page.locator('.wishlist-empty').getByRole('link', { name: 'Explore laminates' }).click();
    await page.getByRole('button', { name: `Save ${walnut}` }).click();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('navigation', { name: 'Mobile navigation' }).getByRole('link', { name: 'Wishlist (1)' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Saved finishes' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    const card = page.locator('.wishlist-card');
    await card.getByRole('button', { name: 'Add 10 sheets' }).click();
    await expect(card.getByRole('link', { name: 'View cart' })).toBeFocused();
    await card.getByRole('link', { name: 'View cart' }).click();
    const order = page.getByRole('complementary', { name: 'Order summary' });
    const decrease = page.getByRole('button', { name: `Decrease ${walnut} quantity` });
    await expect(decrease).toBeDisabled();
    await expect(order.getByText('₹28,910', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: `Increase ${walnut} quantity` }).click();
    await expect(order.getByText('₹31,801', { exact: true })).toBeVisible();
    await decrease.click();
    await expect(decrease).toBeDisabled();
    await expect(order.getByRole('link', { name: 'Proceed to checkout' })).toHaveAttribute('href', '/checkout');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.getByRole('button', { name: `Remove ${walnut}`, exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Your cart is empty.' })).toBeFocused();
    await page.getByRole('link', { name: 'View saved finishes' }).click();
    await expect(card.getByRole('heading', { name: walnut })).toBeVisible();
});

test('wishlist preserves a quote-only finish and pre-fills the existing quote flow', async ({ page }) => {
    await page.goto('/catalog');
    await page.getByRole('button', { name: 'Save Exterior Teak' }).click();
    await page.getByRole('link', { name: 'Wishlist (1)' }).click();
    const card = page.locator('.wishlist-card');
    await expect(card.getByText('Price on Request')).toBeVisible();
    await expect(card.getByRole('button', { name: /^Add/ })).toHaveCount(0);
    await card.getByRole('link', { name: 'Request a quote' }).click();
    await expect(page.locator('textarea[name=products]')).toHaveValue('Exterior Teak (GAT-EX-001)');
});
