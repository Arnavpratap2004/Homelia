import { expect, test, type Page } from '@playwright/test';

const business = { id: 'b2b-1', name: 'Test B2B Client', email: 'b2b@homelia.in', phone: '+91 98765 43212', companyName: 'BuildRight Constructions', role: 'B2B_CUSTOMER', isVerified: true, shippingAddress: { name: 'Site office', phone: '9876543212', street: 'Plot 4, Industrial Area', city: 'Patna', state: 'Bihar', pincode: '800001' } };
const admin = { id: 'admin-1', name: 'Homelia Admin', email: 'admin@homelia.in', phone: '+91 98765 43210', companyName: null, role: 'ADMIN', isVerified: true };

async function seedSession(page: Page, user: object, token = 'test-access') {
    await page.addInitScript(([stored, access]) => {
        localStorage.setItem('token', access as string);
        localStorage.setItem('refreshToken', 'test-refresh');
        localStorage.setItem('user', JSON.stringify(stored));
    }, [user, token] as const);
}

test('a stored role is checked with the server before an account page opens', async ({ page }) => {
    // Someone edits localStorage to claim ADMIN; the server says the account is a business customer
    await seedSession(page, { ...business, role: 'ADMIN' });
    await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, data: business } }));
    await page.route('**/api/orders**', route => route.fulfill({ json: { success: true, data: [] } }));
    await page.route('**/api/quotes**', route => route.fulfill({ json: { success: true, data: [] } }));
    await page.route('**/api/invoices**', route => route.fulfill({ json: { success: true, data: [] } }));
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'My orders' })).toBeVisible();
    expect(JSON.parse(await page.evaluate(() => localStorage.getItem('user') || '{}')).role).toBe('B2B_CUSTOMER');
});

test('an expired access token is renewed once and the request retried', async ({ page }) => {
    await seedSession(page, business, 'expired-access');
    let refreshCalls = 0;
    await page.route('**/api/auth/refresh', async route => {
        refreshCalls++;
        expect(route.request().postDataJSON()).toEqual({ refreshToken: 'test-refresh' });
        await route.fulfill({ json: { success: true, data: { accessToken: 'fresh-access', refreshToken: 'fresh-refresh' } } });
    });
    // Every API call fails with 401 until it carries the renewed token
    const authorised = (route: any, body: object) => route.request().headers().authorization === 'Bearer fresh-access'
        ? route.fulfill({ json: body })
        : route.fulfill({ status: 401, json: { success: false, message: 'Invalid or expired token' } });
    await page.route('**/api/auth/me', route => authorised(route, { success: true, data: business }));
    await page.route('**/api/orders**', route => authorised(route, { success: true, data: [{ id: 'o1', orderNumber: 'ORD-2026-00001', createdAt: '2026-12-01T10:00:00Z', status: 'PENDING', totalAmount: 59500, items: [] }] }));
    await page.route('**/api/quotes**', route => authorised(route, { success: true, data: [] }));
    await page.route('**/api/invoices**', route => authorised(route, { success: true, data: [] }));

    await page.goto('/dashboard');
    await expect(page.getByRole('row', { name: /ORD-2026-00001/ })).toBeVisible();
    // Requests that failed together shared a single refresh
    expect(refreshCalls).toBe(1);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBe('fresh-access');
});

test('a session that cannot be renewed signs the user out', async ({ page }) => {
    await seedSession(page, business, 'expired-access');
    await page.route('**/api/auth/refresh', route => route.fulfill({ status: 401, json: { success: false, message: 'Invalid refresh token' } }));
    // Match API calls only; a plain '**/api/**' glob would also catch Vite's /src/api/ modules
    await page.route(url => url.pathname.startsWith('/api/') && !url.pathname.endsWith('/auth/refresh'), async route => {
        await route.fulfill({ status: 401, json: { success: false, message: 'Invalid or expired token' } });
    });
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
});

test('converting a quote asks where to deliver and sends that address', async ({ page }) => {
    await seedSession(page, business);
    const quote = { id: 'q1', quoteNumber: 'RFQ-2026-00007', createdAt: '2026-12-01T10:00:00Z', status: 'APPROVED', totalAmount: 251000, items: [{ id: 'qi1', product: { name: 'Durian American Walnut', productCode: 'DU-1001' }, requestedQty: 100, quotedQty: 100, quotedPrice: 2510 }] };
    await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, data: business } }));
    await page.route('**/api/orders**', route => route.fulfill({ json: { success: true, data: [] } }));
    await page.route('**/api/invoices**', route => route.fulfill({ json: { success: true, data: [] } }));
    await page.route('**/api/quotes**', async route => {
        if (route.request().method() === 'POST') {
            const body = route.request().postDataJSON();
            expect(body.shippingAddress).toEqual({ ...business.shippingAddress, street: 'Gate 2, Plot 4, Industrial Area' });
            return route.fulfill({ status: 201, json: { success: true, data: { id: 'o9' } } });
        }
        return route.fulfill({ json: { success: true, data: [quote] } });
    });

    await page.goto('/dashboard');
    await page.getByRole('navigation', { name: 'Business account sections' }).getByRole('button', { name: 'My quotes' }).click();
    await page.getByRole('button', { name: 'View quote RFQ-2026-00007' }).click();
    await page.getByRole('button', { name: 'Convert to order' }).click();

    const dialog = page.getByRole('dialog', { name: 'Convert to an order?' });
    await expect(dialog.getByLabel('City')).toHaveValue('Patna');
    await dialog.getByLabel('Address').fill('Gate 2, Plot 4, Industrial Area');
    await dialog.getByRole('button', { name: 'Convert to order' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: 'Quote converted to an order' })).toBeVisible();
});

test('admin invoices escape customer-entered text', async ({ page }) => {
    await seedSession(page, admin);
    const payload = '<img src=x onerror="window.__xss=1">';
    const order = { id: 'o1', orderNumber: 'ORD-2026-00001', createdAt: '2026-12-01T10:00:00Z', status: 'INVOICED', totalAmount: 59500, user: { name: payload, email: 'x@example.com', companyName: payload }, items: [] };
    const invoice = {
        id: 'inv1', invoiceNumber: 'INV/2026-27/00001', invoiceType: 'TAX_INVOICE', issuedAt: '2026-12-01T10:00:00Z',
        subtotal: 50000, cgst: 4500, sgst: 4500, igst: 0, freightCharges: 500, discount: 0, totalAmount: 59500,
        buyerName: payload, buyerAddress: { street: payload, city: 'Patna' }, sellerAddress: { address: 'Patna' }, sellerGstin: '10AAAAA0000A1Z5',
        order: { orderNumber: 'ORD-2026-00001', items: [{ quantity: 20, unitPrice: 2500, taxAmount: 9000, totalPrice: 59000, product: { name: payload, hsnCode: '4823' } }] },
    };
    await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, data: admin } }));
    await page.route('**/api/orders**', route => route.fulfill({ json: { success: true, data: [order], pagination: { total: 1 } } }));
    await page.route('**/api/invoices/order/o1', route => route.fulfill({ json: { success: true, data: [{ id: 'inv1', invoiceType: 'TAX_INVOICE' }] } }));
    await page.route('**/api/invoices/inv1', route => route.fulfill({ json: { success: true, data: invoice } }));

    await page.goto('/admin');
    await page.getByRole('navigation', { name: 'Admin sections' }).getByRole('button', { name: 'Orders' }).click();
    const popupPromise = page.waitForEvent('popup');
    await page.getByRole('button', { name: 'Download invoice for ORD-2026-00001' }).click();
    const popup = await popupPromise;
    await expect(popup.getByRole('heading', { name: 'Tax invoice' })).toBeVisible();
    await expect(popup.locator('img')).toHaveCount(0);
    await expect(popup.getByText(payload).first()).toBeVisible();
    expect(await popup.evaluate(() => (window as any).__xss)).toBeUndefined();
    expect(await popup.evaluate(() => window.opener)).toBeNull();
});
