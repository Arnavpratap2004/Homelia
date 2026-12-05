import { expect, test, type Page } from '@playwright/test';

const tokens = { accessToken: 'test-access', refreshToken: 'test-refresh' };
const business = { id: 'b2b-1', name: 'Test B2B Client', email: 'b2b@homelia.in', phone: '+91 98765 43212', companyName: 'BuildRight Constructions', role: 'B2B_CUSTOMER', isVerified: true };
const dealer = { ...business, id: 'dealer-1', name: 'Test Dealer', email: 'dealer@homelia.in', role: 'DEALER' };
const product = { id: 'p1', name: 'Durian American Walnut', productCode: 'DU-1001', colors: ['#5b3a24'], images: [] };
const order = { id: 'o1', orderNumber: 'ORD-2024-0123', createdAt: '2024-12-20T10:00:00Z', status: 'DELIVERED', paymentStatus: 'PAID', totalAmount: 145000, subtotal: 122881.36, taxAmount: 22118.64, items: [{ id: 'oi1', product, quantity: 50, unitPrice: 2457.63, totalPrice: 145000 }] };

async function signInAsBusiness(page: Page) {
    await page.addInitScript(user => {
        localStorage.setItem('token', 'test-access');
        localStorage.setItem('refreshToken', 'test-refresh');
        localStorage.setItem('user', JSON.stringify(user));
    }, business);
    await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, data: business } }));
    await page.route('**/api/orders**', route => route.fulfill({ json: { success: true, data: new URL(route.request().url()).pathname.endsWith('/o1') ? order : [order] } }));
    await page.route('**/api/quotes**', route => route.fulfill({ json: { success: true, data: [] } }));
    await page.route('**/api/invoices**', route => route.fulfill({ json: { success: true, data: [] } }));
}

test('business sign-in has its own page and does not accept a different role', async ({ page }) => {
    await page.route('**/api/auth/login', async route => {
        expect(route.request().postDataJSON().role).toBe('B2B_CUSTOMER');
        await route.fulfill({ json: { success: true, data: { user: dealer, tokens } } });
    });
    await page.route('**/api/auth/logout', route => route.fulfill({ json: { success: true } }));
    await page.goto('/login');
    await page.getByRole('link', { name: 'Business account' }).click();
    await expect(page).toHaveURL(/\/business\/login$/);
    await expect(page.getByRole('heading', { name: 'Business sign-in' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Homelia' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Create a business account' })).toHaveAttribute('href', '/login?create=business');
    await page.getByLabel('Work email').fill(dealer.email);
    await page.getByLabel('Password', { exact: true }).fill('test-password');
    await page.getByRole('button', { name: 'Sign in to business account' }).click();
    await expect(page.getByRole('alert')).toContainText('isn’t a Homelia business account');
    await expect(page).toHaveURL(/\/business\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
});

test('business dashboard lists orders, opens details and reorders into the cart', async ({ page }) => {
    await signInAsBusiness(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'My orders' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Homelia' })).toBeVisible();
    await expect(page.getByRole('row', { name: /ORD-2024-0123.*Delivered/ })).toBeVisible();

    await page.getByRole('button', { name: 'View details for ORD-2024-0123' }).click();
    const drawer = page.getByRole('dialog', { name: 'Order ORD-2024-0123' });
    await expect(drawer.getByText('Durian American Walnut')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    const sections = page.getByRole('navigation', { name: 'Business account sections' });
    await sections.getByRole('button', { name: 'My quotes' }).click();
    await expect(page.getByRole('heading', { name: 'No quotes yet' })).toBeVisible();
    await sections.getByRole('button', { name: 'Profile & settings' }).click();
    await expect(page.getByLabel('Company name')).toHaveValue(business.companyName);
    await sections.getByRole('button', { name: 'My orders' }).click();

    await page.getByRole('button', { name: 'Reorder ORD-2024-0123' }).click();
    await expect(page).toHaveURL(/\/cart$/);
});

test('business dashboard fits a phone and keeps order details reachable', async ({ page }) => {
    await signInAsBusiness(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'My orders' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expect(page.getByRole('button', { name: 'Reorder ORD-2024-0123' })).toBeInViewport();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await page.getByRole('navigation', { name: 'Business account sections' }).getByRole('button', { name: 'Invoices' }).click();
    await expect(page.getByRole('heading', { name: 'No invoices yet' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
