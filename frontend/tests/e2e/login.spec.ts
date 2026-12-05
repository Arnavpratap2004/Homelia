import { expect, test } from '@playwright/test';

const tokens = { accessToken: 'test-access', refreshToken: 'test-refresh' };
const business = { id: 'business-123', name: 'Studio Buyer', email: 'buyer@example.com', phone: '9876543210', companyName: 'Walnut Studio', role: 'B2B_CUSTOMER', isVerified: true };

test('desktop login shows the showroom and trust row, with a clear account picker', async ({ page }) => {
    await page.setViewportSize({ width: 1586, height: 992 });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in to Homelia' })).toBeVisible();
    const photo = page.locator('.login-photo img');
    await expect.poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await expect(page.locator('.store-trust')).toBeInViewport({ ratio: .99 });

    const personal = page.getByRole('button', { name: 'Personal account' });
    await personal.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Personal sign-in' })).toBeFocused();
    await expect(page.getByRole('main').getByLabel('Email address', { exact: true })).toHaveAttribute('autocomplete', 'username');
    await expect(page.locator('.store-trust')).toBeInViewport({ ratio: .99 });
    await page.getByRole('button', { name: 'Create a personal account' }).click();
    await expect(page.getByRole('heading', { name: 'Create a personal account' })).toBeFocused();
    await expect(page.getByLabel('Password', { exact: true })).toHaveAttribute('autocomplete', 'new-password');
    await page.getByRole('button', { name: 'Back to sign-in' }).click();
    await page.getByRole('button', { name: 'Change account type' }).click();
    await expect(page.getByRole('heading', { name: 'Sign in to Homelia' })).toBeFocused();
    await expect(page.getByRole('link', { name: 'Dealer account' })).toHaveAttribute('href', '/dealer/login');
});

test('narrow personal sign-in fits and password help goes to account support', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/login?next=checkout');
    await expect(page.getByRole('heading', { name: 'Personal sign-in' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);

    const password = page.getByLabel('Password', { exact: true });
    await password.fill('example-password');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(password).toHaveAttribute('type', 'password');
    await expect(password).toHaveValue('example-password');
    await page.getByRole('button', { name: 'Forgot password?' }).click();
    await expect(page.getByRole('button', { name: 'Forgot password?' })).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('link', { name: 'contact Homelia support' }).click();
    await expect(page).toHaveURL(/\/contact\?topic=account#send-message$/);
    await expect(page.getByRole('combobox', { name: 'Subject', exact: true })).toHaveValue('Account Support');
});

test('business registration keeps the existing business role and dashboard destination', async ({ page }) => {
    await page.route('**/api/auth/register', async route => {
        expect(route.request().postDataJSON()).toMatchObject({ name: business.name, email: business.email, phone: business.phone, companyName: business.companyName, role: business.role });
        await route.fulfill({ status: 201, json: { success: true, data: { user: business, tokens } } });
    });
    await page.route('**/api/auth/me', route => route.fulfill({ json: { success: true, data: business } }));
    await page.goto('/login');
    await page.getByRole('link', { name: 'Business account' }).click();
    await expect(page).toHaveURL(/\/business\/login$/);
    await page.getByRole('link', { name: 'Create a business account' }).click();
    await expect(page).toHaveURL(/\/login\?create=business$/);
    await page.getByRole('main').getByLabel('Email address', { exact: true }).fill(business.email);
    await page.getByLabel('Full name').fill(business.name);
    await page.getByLabel('Phone').fill(business.phone);
    await page.getByLabel('Company name (optional)').fill(business.companyName);
    await page.getByLabel('Password', { exact: true }).fill('test-password');
    await page.getByRole('button', { name: 'Create account', exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
});

test('staff sign-in uses the admin portal and does not accept a different role', async ({ page }) => {
    await page.route('**/api/auth/login', async route => {
        expect(route.request().postDataJSON().role).toBe('ADMIN');
        await route.fulfill({ json: { success: true, data: { user: business, tokens } } });
    });
    await page.route('**/api/auth/logout', route => route.fulfill({ json: { success: true } }));
    await page.goto('/login');
    await page.getByRole('link', { name: 'Admin sign-in' }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByRole('heading', { name: 'Admin sign-in' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Homelia' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Choose a different account' })).toHaveAttribute('href', '/login');
    await page.getByLabel('Work email').fill(business.email);
    await page.getByLabel('Password', { exact: true }).fill('test-password');
    await page.getByRole('button', { name: 'Sign in to admin' }).click();
    await expect(page.getByRole('alert')).toContainText('isn’t a Homelia staff account');
    await expect(page).toHaveURL(/\/admin\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
});

test('admin pages send signed-out visitors to the admin sign-in', async ({ page }) => {
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByRole('heading', { name: 'Admin sign-in' })).toBeVisible();
});
test('dealer sign-in has its own page and does not accept a different role', async ({ page }) => {
    await page.route('**/api/auth/login', async route => {
        expect(route.request().postDataJSON().role).toBe('DEALER');
        await route.fulfill({ json: { success: true, data: { user: business, tokens } } });
    });
    await page.route('**/api/auth/logout', route => route.fulfill({ json: { success: true } }));
    await page.goto('/login');
    await page.getByRole('link', { name: 'Dealer account' }).click();
    await expect(page).toHaveURL(/\/dealer\/login$/);
    await expect(page.getByRole('heading', { name: 'Dealer sign-in' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Homelia' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Request a dealer account' })).toHaveAttribute('href', '/contact?topic=dealer');
    await expect(page.getByRole('link', { name: 'Choose a different account' })).toHaveAttribute('href', '/login');
    await page.getByLabel('Email address').fill(business.email);
    await page.getByLabel('Password', { exact: true }).fill('test-password');
    await page.getByRole('button', { name: 'Sign in to dealer portal' }).click();
    await expect(page.getByRole('alert')).toContainText('isn’t a Homelia dealer account');
    await expect(page).toHaveURL(/\/dealer\/login$/);
    expect(await page.evaluate(() => localStorage.getItem('token'))).toBeNull();
});
test('dealer pages send signed-out visitors to the dealer sign-in', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dealer');
    await expect(page).toHaveURL(/\/dealer\/login$/);
    await expect(page.getByRole('heading', { name: 'Dealer sign-in' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
