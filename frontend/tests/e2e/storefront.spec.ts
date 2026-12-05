import { expect, test } from '@playwright/test';

const walnutId = '11111111-1111-4111-8111-111111111111';
const walnut = {
    id: walnutId, name: 'American Walnut Classic', productCode: 'DUR-WG-001', brand: 'DURIAN',
    category: 'DECORATIVE', finish: 'MATTE', price: '2450', texture: 'Woodgrain', moq: 10, stockQuantity: 50,
    isFeatured: true, isBestseller: true,
};
const oak = {
    ...walnut, id: '11111111-1111-4111-8111-111111111112', name: 'Nordic Oak Natural', productCode: 'DUR-WG-002',
    price: '2680', finish: 'SUEDE', isBestseller: false,
};

test.beforeEach(async ({ page }) => {
    await page.route('**/api/products/featured', route => route.abort());
    await page.route('**/api/products?*', route => {
        const secondPage = new URL(route.request().url()).searchParams.get('page') === '2';
        return route.fulfill({ json: { success: true, data: secondPage ? [oak] : [walnut], pagination: { hasNext: !secondPage } } });
    });
    await page.route(`**/api/products/${walnutId}`, route => route.fulfill({ json: { success: true, data: walnut } }));
});

test('editorial homepage renders photo assets and working discovery links', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Crafted for\s*quiet living\./);
    const hero = page.locator('.home-hero img').first();
    await expect.poll(() => hero.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Rajesh Kumar' }).click();
    await expect(page.locator('.home-story blockquote')).toContainText('The quality is exceptional');
    await page.getByRole('link', { name: /Calm & Minimal/ }).click();
    await expect(page).toHaveURL(/mood=calm/);
    await expect(page.getByRole('heading', { level: 1, name: 'Calm & Minimal' })).toBeVisible();
    await expect(page.getByRole('heading', { name: oak.name })).toBeVisible();
    await expect(page.getByRole('heading', { name: walnut.name })).toHaveCount(0);
});

test('the desktop opening screen fits the header, hero, and stats', async ({ page }) => {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1586, height: 992 }]) {
        await page.setViewportSize(viewport);
        await page.goto('/');
        await page.evaluate(() => document.fonts.ready);
        const hero = await page.locator('.home-hero').boundingBox();
        const stats = await page.getByRole('region', { name: 'Homelia at a glance' }).boundingBox();
        expect(hero!.height).toBeGreaterThan(viewport.height * .74);
        expect(Math.abs(stats!.y + stats!.height - viewport.height)).toBeLessThan(2);
    }
});

test('header search, wishlist persistence, and product quote prefill', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Find your finish' });
    await dialog.getByRole('searchbox').fill('walnut');
    await dialog.getByRole('searchbox').press('Enter');
    await expect(page).toHaveURL(/\/catalog\?q=walnut/);
    await expect(page.getByRole('heading', { name: walnut.name })).toBeVisible();
    await page.getByRole('button', { name: `Save ${walnut.name}` }).click();
    await page.getByRole('link', { name: /^Wishlist/ }).click();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Saved finishes' })).toBeVisible();
    await page.getByRole('link', { name: walnut.name, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: walnut.name })).toBeVisible();
    await page.locator('.store-product-actions').getByRole('link', { name: 'Request a quote' }).click();
    await expect(page.locator('textarea[name=products]')).toHaveValue(`${walnut.name} (${walnut.productCode})`);
});

test('mobile navigation and catalogue inquiry destination', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.getByRole('button', { name: 'Open menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Explore Homelia' });
    await expect(menu.getByRole('link', { name: 'Durian Laminates' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(menu).not.toBeVisible();
    await page.locator('.home-hero').getByRole('link', { name: 'Request catalogue' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Request a catalogue' })).toBeVisible();
    await expect(page.locator('select[name=subject]')).toHaveValue('Catalogue Request');
});

test('sample and email-update requests use the inquiry service', async ({ page }) => {
    const messages: Array<Record<string, string>> = [];
    await page.route('https://api.web3forms.com/submit', async route => {
        messages.push(route.request().postDataJSON());
        await route.fulfill({ json: { success: true } });
    });
    await page.goto(`/sample-order?product=${walnutId}`);
    await page.getByLabel('Full Name').fill('Sample Buyer');
    await page.getByLabel('Phone').fill('9876543210');
    await page.getByLabel('Email *', { exact: true }).fill('buyer@example.com');
    await page.getByLabel('Shipping Address').fill('1 Test Lane, Patna 800001');
    await page.getByRole('button', { name: 'Send sample request' }).click();
    await expect(page.getByRole('heading', { name: 'Sample request sent' })).toBeVisible();
    expect(messages[0].message).toContain(walnut.productCode);
    await page.getByLabel('Email address', { exact: true }).fill('updates@example.com');
    await page.getByRole('button', { name: 'Request email updates' }).click();
    await expect(page.getByText('Thanks! Your request was sent.')).toBeVisible();
    expect(messages[1].email).toBe('updates@example.com');
});
