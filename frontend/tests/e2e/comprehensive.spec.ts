import { test, expect } from '@playwright/test';

const MOCK_UUID = '550e8400-e29b-41d4-a716-446655440000';
const CUSTOMER = {
  id: 'customer-123', email: 'shopper@example.com', name: 'Mobile User',
  phone: '9876543210', role: 'RETAIL_CUSTOMER', isVerified: true, companyName: null, gstNumber: null,
};

test.describe('Homelia Final Comprehensive Suite', () => {

  test.beforeEach(async ({ context, page }) => {
    // PRE-INIT: Strict isolation
    await context.addInitScript(() => {
      window.localStorage.clear();
      window.sessionStorage.clear();
    });

    // Mock: Featured Products
    await page.route('**/api/products/featured', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [{ 
            id: MOCK_UUID, 
            name: 'Testing Laminate', 
            productCode: 'E2E-101',
            brand: 'DURIAN',
            price: '5000',
            moq: 10,
            stockQuantity: 50,
            isFeatured: true 
          }]
        }),
      });
    });
  });

  // 1. PRODUCT DISCOVERY (Baseline)
  test('should display featured products on homepage', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Featured collection' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Testing Laminate' })).toBeVisible();
  });

  // 2. NEGATIVE AUTHENTICATION
  test('should show error banner on invalid credentials', async ({ page }) => {
    await page.route('**/api/auth/login', async route => {
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, message: 'Invalid email or password' }),
      });
    });

    await page.goto('/login');
    await page.getByTestId('portal-b2b').click();
    await expect(page).toHaveURL(/\/business\/login$/);
    await page.getByLabel('Work email').fill('wrong@homelia.in');
    await page.getByLabel('Password', { exact: true }).fill('wrongpass');
    await page.getByRole('button', { name: 'Sign in to business account' }).click();
    const errorBanner = page.getByRole('alert');
    await expect(errorBanner).toBeVisible({ timeout: 15000 });
    await expect(errorBanner).toContainText('Invalid email or password');
  });

  // 3. CART: REMOVAL & STATE
  test('should handle item removal and empty state', async ({ page }) => {
    await page.goto('/');
    await page.locator('.product-card').filter({ hasText: 'Testing Laminate' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('link', { name: /^Cart/ }).click();
    const cart = page.getByRole('region', { name: 'Cart items' });
    await expect(cart.getByRole('heading', { name: 'Testing Laminate' })).toBeVisible();
    await cart.getByRole('button', { name: 'Remove Testing Laminate' }).click();
    await expect(page.getByRole('heading', { name: 'Your cart is empty.' })).toBeVisible();
  });

  // 4. MOBILE: FULL JOURNEY (IPHONE 13)
  test('should complete a full mobile checkout flow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    
    await page.route('**/api/auth/login', route => route.fulfill({ json: {
      success: true, data: { user: CUSTOMER, tokens: { accessToken: 'test-access', refreshToken: 'test-refresh' } },
    } }));
    await page.route('**/api/orders', async route => {
      expect(route.request().postDataJSON().items).toEqual([{ productId: MOCK_UUID, quantity: 10 }]);
      await route.fulfill({ status: 201, json: { success: true, data: { orderNumber: 'ORD-MOB-202', totalAmount: '59500' } } });
    });

    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Homelia home' })).toBeVisible();
    await page.locator('.product-card').filter({ hasText: 'Testing Laminate' }).getByRole('button', { name: 'Add to cart' }).click();
    await page.getByRole('link', { name: /^Cart/ }).click();
    await page.getByRole('link', { name: 'Proceed to checkout' }).click();
    await page.getByRole('link', { name: 'Sign in', exact: true }).click();
    await page.getByTestId('login-email').fill(CUSTOMER.email);
    await page.getByTestId('login-password').fill('test-password');
    await page.locator('.auth-form button[type=submit]').click();
    await expect(page).toHaveURL(/\/checkout$/);

    // Checkout Form
    await page.locator('input[placeholder*="Arnav Sharma"]').fill('Mobile User');
    await page.locator('input[placeholder*="91"]').fill('9876543210');
    await page.locator('input[placeholder*="Street address"]').fill('Mobile Lane 101');
    await page.locator('div.input-group:has-text("City") input').fill('Mumbai');
    await page.locator('div.input-group:has-text("Pincode") input').fill('400001');

    await page.locator('button:has-text("Continue to Details")').click();
    await page.getByRole('button', { name: 'Review order' }).click();
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.getByRole('heading', { name: 'Order placed' })).toBeVisible();
    await expect(page.getByText('ORD-MOB-202')).toBeVisible();
  });

});
