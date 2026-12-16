import { expect, test } from '@playwright/test';

test('contact page links to Patna visit information and shop shortcuts on desktop and mobile', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/contact');
    await expect(page.getByRole('heading', { level: 1, name: 'Get in touch.' })).toBeVisible();
    const intro = page.locator('.reach-intro');
    await expect(intro.getByRole('link', { name: '+91 98352 68202' })).toHaveAttribute('href', 'tel:+919835268202');
    await expect(intro.getByRole('link', { name: 'prabhatkumarbxr@gmail.com' })).toHaveAttribute('href', /^mailto:/);
    await intro.getByRole('link', { name: 'Visit us in Patna' }).click();
    await expect(page).toHaveURL(/#visit-patna$/);
    const visit = page.getByRole('region', { name: 'Visit us in Patna' });
    await expect(visit.getByRole('heading')).toBeInViewport();
    await expect(visit.getByText('Monday–Saturday')).toBeVisible();
    await expect(visit.getByRole('link', { name: /Get directions/ })).toHaveAttribute('href', 'https://maps.app.goo.gl/4cpma6sbt2fWT4HfA');
    await expect(visit.getByRole('link', { name: /Review us on Google/ })).toHaveAttribute('href', 'https://g.page/r/CeV3dMqPqYzfEBM/review');
    const shortcuts = page.getByRole('navigation', { name: 'Contact quick links' });
    await expect(shortcuts.getByRole('link', { name: 'Browse catalogue' })).toHaveAttribute('href', '/catalog');
    await page.setViewportSize({ width: 320, height: 740 });
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await expect(page.getByLabel('Email address *', { exact: true })).toBeVisible();
});

test('contact form keeps the prefilled topic and preserves the message when a submission fails', async ({ page }) => {
    const requests: Record<string, string>[] = [];
    await page.route('https://api.web3forms.com/submit', route => {
        requests.push(route.request().postDataJSON());
        return route.fulfill({ json: { success: requests.length === 2 } });
    });
    await page.goto('/contact?topic=catalogue');
    const form = page.getByRole('region', { name: 'Send a message' });
    await expect(form.getByLabel('Subject')).toHaveValue('Catalogue Request');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(form.getByLabel('Full name')).toBeFocused();
    expect(requests).toHaveLength(0);
    await form.getByLabel('Full name').fill('Sample Buyer');
    await form.getByLabel('Phone').fill('9876543210');
    await form.getByLabel('Email address').fill('buyer@example.com');
    await form.getByLabel('Message *', { exact: true }).fill('Could you send the Durian Export catalogue?');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(form.getByRole('alert')).toContainText('We couldn’t send your message');
    await expect(form.getByLabel('Message *', { exact: true })).toHaveValue('Could you send the Durian Export catalogue?');
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(form.getByRole('heading', { name: 'Message sent' })).toBeVisible();
    expect(requests[1]).toMatchObject({ name: 'Sample Buyer', email: 'buyer@example.com', replyto: 'buyer@example.com', topic: 'Catalogue Request', message: 'Could you send the Durian Export catalogue?' });
    await form.getByRole('button', { name: 'Send another message' }).click();
    await expect(form.getByLabel('Full name')).toHaveValue('');
    await expect(form.getByLabel('Subject')).toHaveValue('Catalogue Request');
});
