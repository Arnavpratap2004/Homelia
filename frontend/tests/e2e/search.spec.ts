import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    // Use the bundled catalogue so results are predictable
    await page.route(url => url.pathname.startsWith('/api/'), route => route.abort());
});

const count = (page: Page) => page.locator('.catalog-count');
const results = (page: Page) => page.getByRole('region', { name: 'Laminate results' }).getByRole('article');

test('local words like mica and sunmica show every laminate with an explanation', async ({ page }) => {
    await page.goto('/catalog?q=sunmica%20in%20patna');
    await expect(count(page)).toHaveText('12 laminates');
    await expect(page.getByText(/Mica and sunmica are other names for laminates/)).toBeVisible();
});

test('everyday words, plurals and small typos still find the right finishes', async ({ page }) => {
    await page.goto('/catalog?q=wooden');
    await expect(results(page).first().getByRole('heading')).toContainText(/Walnut|Oak|Teak/);
    await expect(results(page).getByRole('heading', { name: 'Charcoal Slate' })).toHaveCount(0);

    await page.goto('/catalog?q=walnutt');
    await expect(results(page).first().getByRole('heading')).toHaveText('American Walnut Classic');

    await page.goto('/catalog?q=almirah%20laminates');
    await expect(results(page).getByRole('heading', { name: 'American Walnut Classic' })).toBeVisible();
});

test('a search with no matches offers popular searches', async ({ page }) => {
    await page.goto('/catalog?q=zebrawood');
    await expect(page.getByRole('heading', { name: 'No matching laminates' })).toBeVisible();
    await page.getByRole('list', { name: 'Popular searches' }).getByRole('button', { name: 'Woodgrain' }).click();
    await expect(page).toHaveURL(/q=woodgrain/);
    await expect(results(page).first()).toBeVisible();
});

test('the header search suggests laminates while typing', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Find your finish' });
    await dialog.getByRole('searchbox').fill('marble');
    const suggestions = dialog.getByRole('list', { name: 'Matching laminates' });
    await expect(suggestions.getByRole('link').first()).toContainText('Charcoal Slate');
    await suggestions.getByRole('link', { name: /Charcoal Slate/ }).click();
    await expect(page.getByRole('heading', { name: 'Charcoal Slate', level: 1 })).toBeVisible();
});

test('each page has its own title, description and canonical link', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Laminates & Sunmica in Patna/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.homelia.studio/');
    const business = JSON.parse(await page.locator('script[type="application/ld+json"]').first().textContent() || '{}');
    expect(business).toMatchObject({ '@type': 'HomeAndConstructionBusiness', address: { addressLocality: 'Patna', postalCode: '801503' } });

    await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Contact' }).click();
    await expect(page).toHaveTitle(/Laminate Showroom near RPS More, Patna/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://www.homelia.studio/contact');
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);

    // Search results stay out of Google; account pages too
    await page.goto('/catalog?q=walnut');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
    await page.goto('/catalog');
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await page.goto('/login');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
});

test('the home page tells visitors about the Patna showroom', async ({ page }) => {
    await page.goto('/');
    const local = page.getByRole('region', { name: 'Laminates & sunmica in Patna' });
    await expect(local.getByText('Near RPS More, Patna, Bihar 801503')).toBeVisible();
    await expect(local.getByRole('link', { name: 'Call +91 98352 68202' })).toHaveAttribute('href', 'tel:+919835268202');
});
