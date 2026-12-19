import { expect, test } from '@playwright/test';

test('desktop bulk opening fits the header, project photo and trade benefits', async ({ page }) => {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1586, height: 992 }]) {
        await page.setViewportSize(viewport);
        await page.goto('/bulk-order');
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Bulk orders &\s*trade partnerships/);
        await page.evaluate(() => document.fonts.ready);
        const hero = page.getByRole('img', { name: /Two trade professionals/ });
        await expect.poll(() => hero.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
        const benefits = page.getByRole('region', { name: 'Trade benefits' });
        await expect(benefits.getByRole('heading')).toHaveCount(4);
        const bounds = await benefits.boundingBox();
        expect(Math.abs(bounds!.y + bounds!.height - viewport.height)).toBeLessThan(2);
    }
    await page.getByRole('link', { name: 'Talk to sales', exact: true }).click();
    await expect(page).toHaveURL(/#bulk-sales$/);
    await expect(page.getByRole('heading', { name: 'Talk to sales', exact: true })).toBeInViewport();
});

test('bulk wizard validates both steps, preserves details and can retry a failed enquiry', async ({ page }) => {
    const requests: Record<string, string>[] = [];
    await page.route('https://api.web3forms.com/submit', route => {
        requests.push(route.request().postDataJSON());
        return requests.length === 1
            ? route.fulfill({ status: 503, json: { success: false } })
            : route.fulfill({ json: { success: true } });
    });
    await page.goto('/bulk-order');
    await page.getByRole('link', { name: 'Start bulk enquiry' }).click();
    await expect(page).toHaveURL(/#bulk-enquiry$/);
    await page.getByRole('radio', { name: 'Gattani' }).check();
    await page.getByRole('checkbox', { name: 'Decorative' }).check();
    await page.getByRole('checkbox', { name: 'Exterior' }).check();
    await page.getByLabel('Estimated sheets per order').fill('0');
    await page.getByRole('button', { name: 'Continue to business details' }).click();
    await expect(page.getByLabel('Estimated sheets per order')).toBeFocused();
    await page.getByLabel('Estimated sheets per order').fill('200');
    await page.getByLabel('Order frequency').selectOption('quarterly');
    await page.getByLabel('Project notes').fill('Walnut finishes for a hotel fit-out.');
    await page.getByRole('button', { name: 'Continue to business details' }).click();
    const sidebar = page.getByRole('complementary', { name: 'Your enquiry' });
    for (const detail of ['Gattani', 'Decorative, Exterior', '200 sheets', 'Quarterly']) {
        await expect(sidebar.getByText(detail, { exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Send bulk enquiry' }).click();
    await expect(page.getByLabel('Company / firm name')).toBeFocused();
    expect(requests).toHaveLength(0);
    await page.getByLabel('Company / firm name').fill('Test Studio');
    await page.getByLabel('Business type').selectOption('architect');
    await page.getByLabel('Full name').fill('Test Buyer');
    await page.getByLabel('Email *', { exact: true }).fill('buyer@example.com');
    await page.getByLabel('Phone *', { exact: true }).fill('9876543210');
    await page.getByLabel('City').fill('Patna');
    await page.getByLabel('State').selectOption('Bihar');
    await page.locator('summary').filter({ hasText: 'Additional business details' }).click();
    await page.getByLabel('PIN code', { exact: true }).fill('800001');
    await sidebar.getByRole('button', { name: 'Edit order details' }).click();
    await expect(page.getByRole('radio', { name: 'Gattani' })).toBeChecked();
    await expect(page.getByLabel('Estimated sheets per order')).toHaveValue('200');
    await page.getByRole('checkbox', { name: 'Exterior' }).uncheck();
    await page.getByRole('button', { name: 'Continue to business details' }).click();
    await expect(page.getByLabel('Company / firm name')).toHaveValue('Test Studio');
    await expect(sidebar.getByText('Decorative', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Send bulk enquiry' }).click();
    await expect(page.getByRole('alert')).toContainText('Your details are still here');
    await expect(page.getByLabel('Company / firm name')).toHaveValue('Test Studio');
    await page.getByRole('button', { name: 'Send bulk enquiry' }).click();
    await expect(page.getByRole('heading', { name: 'Bulk enquiry sent' })).toBeFocused();
    expect(requests).toHaveLength(2);
    expect(requests[1]).toMatchObject({ company_name: 'Test Studio', preferred_brand: 'gattani', product_categories: 'decorative', estimated_volume: '200', order_frequency: 'quarterly', city: 'Patna', state: 'Bihar', pincode: '800001', special_requirements: 'Walnut finishes for a hotel fit-out.', replyto: 'buyer@example.com' });
    await expect(page.getByText(requests[1].reference_id, { exact: true })).toBeVisible();
});

test('mobile form stays within the viewport and dealer CTA prefills the right contact topic', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/bulk-order');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.getByRole('link', { name: 'Start bulk enquiry' }).click();
    await page.getByRole('button', { name: 'Continue to business details' }).click();
    await expect(page.getByLabel('Company / firm name')).toBeVisible();
    await page.setViewportSize({ width: 320, height: 740 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.getByRole('link', { name: 'Explore dealer partnerships' }).click();
    await expect(page).toHaveURL(/\/contact\?topic=dealer$/);
    await expect(page.locator('select[name=subject]')).toHaveValue('Dealer Registration');
});
