import { AUTH_FILE, expect, expectNoSidewaysScroll, hasLogin, lowContrastTexts, PRIVATE_ROUTES, PUBLIC_ROUTES, saveTheme, test } from './helpers';

const modes = ['dark', 'light'] as const;

for (const route of PUBLIC_ROUTES) {
    test(`${route} fits the screen without errors`, async ({ page, errors }) => {
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        await expectNoSidewaysScroll(page);
        await expect(page.getByRole('main')).toHaveCount(1);
        await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
        expect(errors).toEqual([]);
    });
}

test('an unknown address shows the 404 page', async ({ page, errors }) => {
    // Other unknown addresses send a signed-out person to the sign-in page.
    await page.goto('/auth/no/such/page');
    await page.waitForLoadState('networkidle'); // Next.js loads a 404 page twice
    await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
    await expectNoSidewaysScroll(page);
    expect(errors).toEqual([]);
});

test.describe('signed in', () => {
    test.skip(!hasLogin, 'Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to test these screens');
    test.use({ storageState: hasLogin ? AUTH_FILE : undefined });

    for (const mode of modes) {
        for (const route of PRIVATE_ROUTES) {
            test(`${route} in ${mode} fits, is readable and has no errors`, async ({ page, errors }) => {
                await page.emulateMedia({ reducedMotion: 'reduce' });
                await saveTheme(page, { mode, preset: 'neutral' });
                await page.goto(route);
                await page.waitForLoadState('networkidle');
                await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
                await expectNoSidewaysScroll(page);
                expect(await lowContrastTexts(page)).toEqual([]);
                expect(errors).toEqual([]);
            });
        }
    }

    test('the save button of the log stays above the phone tabs', async ({ page, isMobile }) => {
        test.skip(!isMobile, 'phone layout');
        await page.goto('/dashboard/daily');
        const save = page.getByRole('button', { name: /^(Save|Update)/ }).last();
        const tabs = page.getByRole('navigation', { name: 'Main' }).last();
        const [button, bar] = [await save.boundingBox(), await tabs.boundingBox()];
        expect(button!.y + button!.height).toBeLessThanOrEqual(bar!.y);
    });
});
