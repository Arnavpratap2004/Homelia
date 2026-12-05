import { expect, test } from '@playwright/test';

const product = 'American Walnut Classic (DUR-WG-001)';
const quotePath = `/request-quote?${new URLSearchParams({ brand: 'durian', product })}`;

test('quote preserves the prefilled project and contact details, retries and shows a receipt', async ({ page }) => {
    const requests: Record<string, string>[] = [];
    await page.route('https://api.web3forms.com/submit', route => {
        requests.push(route.request().postDataJSON());
        return route.fulfill({ status: requests.length === 1 ? 503 : 200, json: { success: requests.length === 2 } });
    });
    await page.goto(quotePath);
    await expect(page.getByRole('heading', { level: 1, name: 'Request a project quote.' })).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Durian' })).toBeChecked();
    const products = page.getByLabel('Products or finishes');
    await expect(products).toHaveValue(product);
    const cover = page.locator('.rq-cover img');
    await expect.poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    await page.getByRole('checkbox', { name: 'Rockstar' }).check();
    const quantity = page.getByRole('spinbutton', { name: /Estimated quantity/ });
    await quantity.fill('0');
    const next = page.getByRole('button', { name: 'Continue to contact details' });
    await next.click();
    await expect(quantity).toBeFocused();
    await quantity.fill('60');
    await page.getByLabel('When do you need it?').selectOption('1-month');
    await page.getByText('Add project notes', { exact: true }).click();
    await page.getByLabel('Project notes', { exact: true }).fill('Please price delivery to Patna.');
    await next.click();
    await expect(page.getByRole('heading', { name: 'Where should we send your quote?' })).toBeFocused();
    const summary = page.getByRole('region', { name: 'Your project' });
    for (const entry of ['American Walnut Classic', 'DUR-WG-001', 'Durian & Rockstar', '60 sheets', 'Within a month']) {
        await expect(summary.getByText(entry, { exact: true })).toBeVisible();
    }

    const submit = page.getByRole('button', { name: 'Send quote request' });
    await submit.click();
    await expect(page.getByLabel('Contact name')).toBeFocused();
    expect(requests).toHaveLength(0);
    await page.getByLabel('Contact name').fill('Sample Buyer');
    await page.getByLabel('Company name').fill('Test Studio');
    await page.getByLabel('Email address *', { exact: true }).fill('buyer@example.com');
    await page.getByLabel('Phone number').fill('+91 98765 43210');
    await page.getByLabel('City *', { exact: true }).fill('Patna');
    await summary.getByRole('button', { name: 'Edit project details' }).click();
    await expect(page.getByLabel('Project notes', { exact: true })).toHaveValue('Please price delivery to Patna.');
    await expect(page.getByRole('checkbox', { name: 'Rockstar' })).toBeChecked();
    await quantity.fill('75');
    await next.click();
    await expect(page.getByLabel('Contact name')).toHaveValue('Sample Buyer');
    await expect(summary.getByText('75 sheets', { exact: true })).toBeVisible();
    await submit.click();
    await expect(page.getByRole('alert')).toContainText('Your details are still here');
    await submit.click();
    await expect(page.getByRole('heading', { name: 'Quote request received.' })).toBeFocused();
    expect(requests).toHaveLength(2);
    expect(requests[1]).toMatchObject({ company_name: 'Test Studio', preferred_brand: 'both', products_of_interest: product, estimated_quantity: '75', timeline: '1-month', additional_notes: 'Please price delivery to Patna.', city: 'Patna', replyto: 'buyer@example.com' });
    await expect(page.getByText(requests[1].reference_id, { exact: true })).toBeVisible();
    await expect(page.getByText('75 sheets · Within a month', { exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore more laminates' })).toHaveAttribute('href', '/catalog');
});

test('quote form fits a narrow viewport and does not require a brand preference', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/request-quote');
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await expect(page.getByRole('checkbox', { name: 'Durian' })).not.toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Rockstar' })).not.toBeChecked();
    await expect(page.getByRole('link', { name: /Talk to our Patna team/ })).toHaveAttribute('href', 'tel:+919835268202');
    await page.getByRole('button', { name: 'Continue to contact details' }).click();
    await expect(page.getByRole('region', { name: 'Your project' }).getByText('No preference')).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'What are you looking for?' })).toBeFocused();
});
