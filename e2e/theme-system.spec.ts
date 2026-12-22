import { expect, lowContrastTexts, rootStyle, saveTheme, test, type SavedTheme } from './helpers';

const PRESETS = ['dusk', 'neutral', 'rose-pine', 'catppuccin', 'tokyo-night', 'nord', 'gruvbox'];

const loudCustom: SavedTheme = {
    mode: 'dark',
    selectedCustomId: 'custom-1',
    customThemes: [{
        id: 'custom-1', name: 'Loud', nameAuto: false,
        seed: {
            mode: 'light', pts: [[0.16, 0], [0.75, 0], [0.4, 0]], count: 3,
            intensity: 1, grain: 1, clear: 1, harmony: 'free', mirror: false,
        },
    }],
};

const themes: [string, SavedTheme, string, string][] = [
    ['light dusk', { mode: 'light', preset: 'dusk' }, 'light', '#E8E4F8'],
    ['light neutral', { mode: 'light', preset: 'neutral' }, 'light', '#F2F2F4'],
    ['dark rose pine', { mode: 'dark', preset: 'rose-pine' }, 'dark', '#13111D'],
    ['light catppuccin', { mode: 'light', preset: 'catppuccin' }, 'light', '#E4E7EE'],
    ['dark tokyo night', { mode: 'dark', preset: 'tokyo-night' }, 'dark', '#12131A'],
    ['light nord', { mode: 'light', preset: 'nord' }, 'light', '#E3E7EF'],
    ['dark gruvbox', { mode: 'dark', preset: 'gruvbox' }, 'dark', '#17191A'],
];

for (const [name, theme, mode, frame] of themes) {
    test(`${name} is there before the app starts and after a reload`, async ({ page, errors }) => {
        await saveTheme(page, theme);
        for (const load of [() => page.goto('/', { waitUntil: 'commit' }), () => page.reload({ waitUntil: 'commit' })]) {
            await load();
            // The body is parsed after the inline script, so this is the first thing a person can see.
            await page.waitForSelector('body', { state: 'attached' });
            const html = page.locator('html');
            expect(await html.getAttribute('data-mode')).toBe(mode);
            expect(await html.getAttribute('data-theme')).toBe(theme.preset);
            expect(await rootStyle(page, '--surface-0')).toBe(frame);
            await page.waitForLoadState('networkidle');
            expect(await rootStyle(page, '--surface-0')).toBe(frame);
        }
        expect(errors).toEqual([]);
    });
}

for (const colorScheme of ['light', 'dark'] as const) {
    test(`auto follows a ${colorScheme} system, also while the page is open`, async ({ page }) => {
        await page.emulateMedia({ colorScheme });
        await saveTheme(page, { mode: 'auto' });
        await page.goto('/');
        await expect(page.locator('html')).toHaveAttribute('data-mode', colorScheme);
        await page.waitForLoadState('networkidle');
        const other = colorScheme === 'light' ? 'dark' : 'light';
        await page.emulateMedia({ colorScheme: other });
        await expect(page.locator('html')).toHaveAttribute('data-mode', other);
    });
}

for (const route of ['/', '/docs', '/auth/sign-in']) {
    test(`every text on ${route} is readable in every theme`, async ({ page }) => {
        test.slow();
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        const all: SavedTheme[] = [
            ...PRESETS.flatMap((preset) => [{ preset, mode: 'dark' as const }, { preset, mode: 'light' as const }]),
            loudCustom,
        ];
        for (const theme of all) {
            await page.evaluate((value) => localStorage.setItem('identity-shift.theme.v1', value), JSON.stringify(theme));
            await page.reload();
            await expect(page.locator('html')).toHaveAttribute('data-theme', theme.preset ?? 'custom');
            await page.waitForLoadState('networkidle');
            expect.soft(await lowContrastTexts(page), `${theme.preset ?? 'custom'} ${theme.mode}`).toEqual([]);
        }
    });
}
