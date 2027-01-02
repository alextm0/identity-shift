import { expect, test, type Page } from '@playwright/test';

// next-themes inside Neon Auth emits an inline script that our CSP nonce intentionally blocks.
// First hash is dev build, second hash is prod build.
const EXPECTED_CSP_NOISE = [
    /sha256-rbbnijHn7DZ6ps39myQ3cVQF1H/,
    /sha256-n46vPwSWuMC0W703pBofImv82Z26xo4LXymv0E9caPk/,
];

function collectErrors(page: Page, { allow404Resource = false } = {}) {
    const errors: string[] = [];
    page.on('pageerror', (error) => {
        errors.push(`pageerror: ${error.message}`);
    });
    page.on('console', (message) => {
        if (message.type() !== 'error') return;
        const text = message.text();
        if (EXPECTED_CSP_NOISE.some((pattern) => pattern.test(text))) return;
        if (allow404Resource && /status of 404/i.test(text)) return;
        errors.push(`console.error: ${text}`);
    });
    return errors;
}

async function expectNoHorizontalOverflow(page: Page) {
    const [scrollWidth, innerWidth] = await page.evaluate(() => [
        document.documentElement.scrollWidth,
        window.innerWidth,
    ]);
    expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
}

test('home page returns 200 with metadata, heading, layout, and security headers', async ({ page }) => {
    const errors = collectErrors(page);
    const response = await page.goto('/');
    expect(response, 'home response should exist').not.toBeNull();
    expect(response!.status()).toBe(200);

    const headers = response!.headers();
    expect(headers['content-security-policy'] ?? '').toContain('nonce-');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(headers['referrer-policy']).toBe('origin-when-cross-origin');

    await page.waitForLoadState('networkidle');
    const title = await page.title();
    expect(title.trim().length).toBeGreaterThan(0);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
});

test('/auth/sign-in returns 200 without errors or horizontal overflow', async ({ page }) => {
    const errors = collectErrors(page);
    const response = await page.goto('/auth/sign-in');
    expect(response, 'sign-in response should exist').not.toBeNull();
    expect(response!.status()).toBe(200);

    await page.waitForLoadState('networkidle');
    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
});

test('/privacy returns 200 with one h1, no errors, and no horizontal overflow', async ({ page }) => {
    const errors = collectErrors(page);
    const response = await page.goto('/privacy');
    expect(response, 'privacy response should exist').not.toBeNull();
    expect(response!.status()).toBe(200);

    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
});

test('/dashboard without a session cookie redirects to /auth/sign-in', async ({ page, request }) => {
    const redirectResponse = await request.get('/dashboard', { maxRedirects: 0 });
    expect(redirectResponse.status()).toBeGreaterThanOrEqual(300);
    expect(redirectResponse.status()).toBeLessThan(400);
    expect(redirectResponse.headers()['location'] ?? '').toContain('/auth/sign-in');

    const errors = collectErrors(page);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/auth\/sign-in/);
    expect(errors).toEqual([]);
});

test('/manifest.webmanifest returns 200 with valid JSON containing a non-empty name', async ({ request }) => {
    const response = await request.get('/manifest.webmanifest');
    expect(response.status()).toBe(200);

    const manifest = await response.json();
    expect(typeof manifest.name).toBe('string');
    expect(manifest.name.trim().length).toBeGreaterThan(0);
});

test('unknown public auth route renders Page not found cleanly', async ({ page }) => {
    // src/proxy.ts redirects unauthenticated non-public routes (like /this-route-does-not-exist-404-check)
    // to /auth/sign-in before Next.js routing runs. Using /auth/... exercises src/app/not-found.tsx.
    // Because the root layout is dynamic (reads CSP nonce headers), Next.js 16 may stream HTTP 200
    // before AuthPage calls notFound() (a soft 404); accept 404 or 200 as long as Page not found renders.
    const errors = collectErrors(page, { allow404Resource: true });
    const response = await page.goto('/auth/this-route-does-not-exist-404-check');
    expect(response, 'not-found response should exist').not.toBeNull();
    expect([200, 404]).toContain(response!.status());

    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expect(errors).toEqual([]);
});
