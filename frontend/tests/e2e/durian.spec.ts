import { expect, test } from '@playwright/test';

const walnutId = '11111111-1111-4111-8111-111111111111';
const finishes = [
    { id: walnutId, name: 'American Walnut Classic', productCode: 'DUR-WG-001', texture: 'Woodgrain', finish: 'MATTE', price: 2450 },
    { id: '11111111-1111-4111-8111-111111111112', name: 'Nordic Oak Natural', productCode: 'DUR-WG-002', texture: 'Woodgrain', finish: 'SUEDE', price: 2680 },
    { id: '11111111-1111-4111-8111-111111111113', name: 'Charcoal Slate', productCode: 'DUR-ST-001', texture: 'Stone', finish: 'TEXTURED', price: 2890 },
    { id: '11111111-1111-4111-8111-111111111114', name: 'Pure White Gloss', productCode: 'DUR-HG-001', texture: 'Solid', finish: 'HIGH_GLOSS', price: 3200 },
].map(item => ({ ...item, brand: 'DURIAN', category: 'DECORATIVE', moq: 10, stockQuantity: 50 }));

test.beforeEach(async ({ page }) => {
    await page.route('**/api/products?*', route => route.fulfill({ json: { success: true, data: finishes, pagination: { hasNext: false } } }));
    await page.route(`**/api/products/${walnutId}`, route => route.fulfill({ json: { success: true, data: finishes[0] } }));
});

test('Durian opening fits the desktop screen and links the walnut shown in the hero', async ({ page }) => {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 1586, height: 992 }]) {
        await page.setViewportSize(viewport);
        await page.goto('/brands/durian');
        await expect(page.getByRole('heading', { name: 'Durian Laminates', level: 1 })).toBeVisible();
        const hero = page.getByRole('img', { name: /Sunlit walnut wall panelling/ });
        await expect.poll(() => hero.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
        await page.evaluate(() => document.fonts.ready);
        const stats = await page.getByRole('region', { name: 'Durian at a glance' }).boundingBox();
        expect(Math.abs(stats!.y + stats!.height - viewport.height)).toBeLessThan(2);
    }
    await page.getByRole('link', { name: /American Walnut Classic Woodgrain/ }).click();
    await expect(page.getByRole('heading', { name: 'American Walnut Classic', level: 1 })).toBeVisible();
});

test('Durian collection links filter the shop and featured finishes can be saved and ordered', async ({ page }) => {
    await page.goto('/brands/durian');
    const featured = page.getByRole('region', { name: 'Featured from Durian' });
    await expect(featured.getByRole('article')).toHaveCount(4);
    await featured.getByRole('button', { name: 'Save Charcoal Slate' }).click();
    await expect(featured.getByRole('button', { name: 'Save Charcoal Slate' })).toHaveAttribute('aria-pressed', 'true');
    const walnutCard = featured.getByRole('article').filter({ has: page.getByRole('heading', { name: 'American Walnut Classic' }) });
    await walnutCard.getByRole('button', { name: 'Add to cart' }).click();
    await expect(walnutCard.getByRole('status')).toHaveText('10 sheets of American Walnut Classic added to cart.');
    await walnutCard.getByRole('link', { name: 'View cart' }).click();
    await expect(page).toHaveURL(/\/cart$/);
    await expect(page.getByRole('link', { name: 'American Walnut Classic', exact: true })).toBeVisible();
    await page.goBack();
    await page.getByRole('link', { name: 'High Gloss', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Durian High Gloss', level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Pure White Gloss' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'American Walnut Classic' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Remove High Gloss filter' }).click();
    await expect(page.getByRole('heading', { name: 'American Walnut Classic' })).toBeVisible();
    await page.goto('/brands/durian');
    await page.getByRole('link', { name: 'Request a Durian quote' }).click();
    await expect(page.getByRole('checkbox', { name: 'Durian', exact: true })).toBeChecked();
});

test('catalogue library pages through nine books and renders the actual PDF', async ({ page }) => {
    await page.goto('/brands/durian');
    await page.getByRole('link', { name: 'Browse catalogues' }).click();
    await expect(page).toHaveURL(/#durian-catalogues$/);
    const library = page.getByRole('region', { name: 'Durian catalogue library' });
    const next = library.getByRole('button', { name: 'Next catalogues' });
    const previous = library.getByRole('button', { name: 'Previous catalogues' });
    await expect(previous).toBeDisabled();
    for (const [count, titles] of [
        ['1–3 of 9', ['Durian Export', 'ECGL', 'Espania Liner']],
        ['4–6 of 9', ['Endeavour', 'Impressions', 'Italia']],
        ['7–9 of 9', ['Lamdoor 2024', 'Romania', 'Figurwoodz']],
    ] as const) {
        await expect(library.getByText(count, { exact: true })).toBeVisible();
        for (const title of titles) {
            const link = library.getByRole('link', { name: `Preview ${title} catalogue` });
            const url = await link.getAttribute('href');
            const response = await page.request.head(url!);
            expect(response.ok()).toBeTruthy();
            expect(response.headers()['content-type']).toContain('application/pdf');
            const cover = library.getByRole('article').filter({ has: page.getByRole('heading', { name: title, exact: true }) }).locator('img');
            await expect.poll(() => cover.evaluate((img: HTMLImageElement) => img.naturalWidth), { message: `${title} cover loaded` }).toBeGreaterThan(0);
        }
        if (count !== '7–9 of 9') await next.click();
    }
    await expect(next).toBeDisabled();
    await previous.click();
    await previous.click();
    const opener = library.getByRole('link', { name: 'Preview ECGL catalogue' });
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'ECGL catalogue preview' });
    await expect(dialog.locator('.cv-page-wrapper canvas').first()).toBeVisible({ timeout: 15_000 });
    await expect(dialog.getByRole('link', { name: 'Download PDF' })).toHaveAttribute('href', /\/ECGL\.pdf$/);
    await dialog.getByRole('button', { name: 'Next page' }).click();
    await expect(dialog.getByRole('textbox', { name: 'Page number' })).toHaveValue('2');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
});

test('Durian reader shows the Homelia logo and switches real PDFs without leaving the viewer', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/brands/durian#durian-catalogues');
    await page.getByRole('link', { name: 'Preview Durian Export catalogue' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('img', { name: 'Homelia' })).toBeVisible();
    await expect(dialog.getByRole('complementary', { name: 'Page thumbnails' })).toBeVisible();
    await expect(dialog.locator('.cv-page-wrapper canvas')).toBeVisible({ timeout: 15_000 });
    const pageNumber = dialog.getByRole('textbox', { name: 'Page number' });
    await pageNumber.fill('6');
    await pageNumber.press('Enter');
    await expect(dialog.getByRole('button', { name: 'Page 6', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(dialog.locator('.cv-page-wrapper [data-page-number="6"] canvas')).toBeVisible();
    await dialog.getByRole('button', { name: 'Zoom in' }).click();
    await expect(dialog.getByRole('textbox', { name: 'Zoom percent' })).toHaveValue('125');
    await dialog.getByRole('button', { name: 'Fit page' }).click();
    await expect(dialog.getByRole('textbox', { name: 'Zoom percent' })).toHaveValue('100');
    await dialog.getByRole('button', { name: 'Hide page thumbnails' }).click();
    const toggle = dialog.getByRole('button', { name: 'Toggle page thumbnails' });
    await expect(toggle).toBeFocused();
    await toggle.click();
    await expect(dialog.getByRole('complementary', { name: 'Page thumbnails' })).toBeVisible();
    const trigger = dialog.getByRole('button', { name: 'Switch catalogue: Durian Export' });
    await trigger.click();
    await expect(dialog.locator('.cv-catalogue-cover')).toHaveCount(9);
    await expect(dialog.getByRole('button', { name: 'Durian Export', exact: true })).toHaveAttribute('aria-current', 'true');
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await trigger.click();
    await dialog.getByRole('button', { name: 'ECGL', exact: true }).click();
    await expect(dialog).toHaveAccessibleName('ECGL catalogue preview');
    await expect(dialog.getByRole('link', { name: 'Download PDF' })).toHaveAttribute('href', /\/ECGL\.pdf$/);
    await expect(pageNumber).toHaveValue('1');
    await expect(dialog.locator('.cv-page-wrapper [data-page-number="1"] canvas')).toBeVisible({ timeout: 15_000 });
});

test('mobile Durian layout fits the screen and shows one catalogue at a time', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/brands/durian');
    await expect(page.getByRole('heading', { name: 'Durian Laminates', level: 1 })).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    const library = page.getByRole('region', { name: 'Durian catalogue library' });
    await expect(library.getByRole('article')).toHaveCount(1);
    await expect(library.getByText('1 of 9', { exact: true })).toBeVisible();
    await library.getByRole('button', { name: 'Next catalogues' }).click();
    await expect(library.getByText('2 of 9', { exact: true })).toBeVisible();
    await expect(library.getByRole('heading', { name: 'ECGL', exact: true })).toBeVisible();
    await page.setViewportSize({ width: 320, height: 720 });
    await library.getByRole('link', { name: 'Preview ECGL catalogue' }).click();
    const dialog = page.getByRole('dialog', { name: 'ECGL catalogue preview' });
    await expect(dialog.getByRole('link', { name: 'Download PDF' })).toBeInViewport();
    await expect(dialog.getByRole('textbox', { name: 'Page number' })).toBeInViewport();
    await expect(dialog.getByRole('button', { name: 'Zoom in' })).toBeInViewport();
    await expect.poll(() => dialog.locator('.cv-header').evaluate(node => node.scrollWidth)).toBe(320);
    await dialog.getByRole('button', { name: 'Close viewer' }).click();
    await expect(dialog).toHaveCount(0);
});
