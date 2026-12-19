import { expect, test, type Page } from '@playwright/test';

const dealer = { id: 'dealer-1', name: 'Test Dealer', email: 'dealer@homelia.in', phone: '+91 98765 43211', companyName: 'Laminate Hub', gstNumber: '27AAAAA0000A1Z6', role: 'DEALER', creditLimit: 650000, isVerified: true };
const product = { id: 'p1', name: 'Test Walnut', sku: 'GAT-1001', brand: 'GATTANI' };

async function signInAsDealer(page: Page, quotes: unknown[] = []) {
    await page.addInitScript(user => {
        localStorage.setItem('token', 'test-access');
        localStorage.setItem('refreshToken', 'test-refresh');
        localStorage.setItem('user', JSON.stringify(user));
    }, dealer);
    await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, data: dealer } }));
    await page.route('**/api/orders**', route => route.fulfill({ json: { success: true, data: [] } }));
    await page.route('**/api/products**', route => route.fulfill({ json: { success: true, data: [product] } }));
    await page.route('**/api/quotes**', async route => {
        if (route.request().method() === 'POST') {
            expect(route.request().postDataJSON()).toMatchObject({ items: [{ productId: product.id, requestedQty: 250 }] });
            expect(route.request().postDataJSON().notes).toContain('Timeline: 1-month');
            return route.fulfill({ status: 201, json: { success: true, data: { id: 'q-new' } } });
        }
        return route.fulfill({ json: { success: true, data: quotes } });
    });
}

test('dealer portal shows the tier, navigates sections and sends a quote request', async ({ page }) => {
    await signInAsDealer(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/dealer');

    await expect(page.getByRole('heading', { name: 'Dealer dashboard' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Homelia' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Silver partner' })).toBeVisible();
    await expect(page.getByText('₹6,50,000')).toBeVisible();

    const sections = page.getByRole('navigation', { name: 'Dealer portal sections' });
    await sections.getByRole('button', { name: 'Partner program' }).click();
    await expect(page.getByRole('button', { name: 'Partner program' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByText('₹8.5 lakh to reach Gold')).toBeVisible();
    await expect(page.getByRole('row', { name: /Silver.*Current/ })).toBeVisible();

    await sections.getByRole('button', { name: 'Quotations' }).click();
    await expect(page.getByRole('heading', { name: 'No quotes yet' })).toBeVisible();
    await page.getByRole('main').getByRole('button', { name: 'Request a quote' }).click();

    const drawer = page.getByRole('dialog', { name: 'Request a quote' });
    await expect(drawer.getByText('27AAAAA0000A1Z6')).toBeVisible();
    await drawer.getByLabel('Product').selectOption(product.id);
    await drawer.getByLabel('Quantity (sheets)').fill('250');
    await drawer.getByLabel('Timeline').selectOption('1-month');
    await drawer.getByRole('button', { name: 'Submit quote request' }).click();

    await expect(drawer).toBeHidden();
    await expect(page.getByRole('status')).toContainText('Quote request sent');
});

test('dealer portal fits a phone and Escape closes the menu and panels', async ({ page }) => {
    await signInAsDealer(page, [{ id: 'q1', quoteNumber: 'QT-1182', createdAt: '2026-12-01T10:00:00Z', status: 'APPROVED', totalAmount: 251000, items: [{ id: 'qi1', product, requestedQty: 100, quotedPrice: 2510 }] }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dealer');

    await expect(page.getByRole('heading', { name: 'Dealer dashboard' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('navigation', { name: 'Dealer portal sections' }).getByRole('button', { name: 'Quotations' }).click();
    await expect(page.getByRole('button', { name: 'Convert to order' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

    await page.getByRole('main').getByRole('button', { name: 'View' }).click();
    const drawer = page.getByRole('dialog', { name: 'Quote QT-1182' });
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
});
