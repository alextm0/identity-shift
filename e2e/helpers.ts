import { test as base, expect, type Page } from '@playwright/test';

export const AUTH_FILE = 'test-results/.auth/user.json';
export const hasLogin = Boolean(process.env.E2E_TEST_EMAIL && process.env.E2E_TEST_PASSWORD);

export const PUBLIC_ROUTES = ['/', '/docs', '/auth/sign-in', '/auth/sign-up', '/auth/forgot-password'];
export const PRIVATE_ROUTES = [
    '/dashboard', '/dashboard/finish', '/dashboard/daily', '/dashboard/sprint', '/dashboard/sprint/metrics', '/dashboard/weekly',
    '/dashboard/monthly', '/dashboard/statistics', '/dashboard/year', '/dashboard/planning', '/dashboard/export', '/review', '/account/settings', '/account/settings/today', '/account/settings/appearance',
    '/account/settings/vacations',
];

const STORAGE_KEY = 'identity-shift.theme.v1';

export interface SavedTheme {
    mode?: 'auto' | 'light' | 'dark';
    preset?: string;
    selectedCustomId?: string;
    customThemes?: object[];
}

/** Saves a theme once, before the first page script runs. Reloads then keep what the test changed. */
export async function saveTheme(page: Page, theme: SavedTheme) {
    await page.addInitScript(([key, value]) => {
        if (!sessionStorage.getItem('seeded')) {
            localStorage.setItem(key, value);
            sessionStorage.setItem('seeded', '1');
        }
    }, [STORAGE_KEY, JSON.stringify(theme)] as const);
}

export const savedTheme = (page: Page) =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), STORAGE_KEY);

export const rootStyle = (page: Page, name: string) =>
    page.evaluate((n) => document.documentElement.style.getPropertyValue(n), name);

// next-themes, inside the Neon Auth provider, adds an inline script that our security policy blocks on purpose.
// The first hash is the development build, the second the production build.
const EXPECTED = [/sha256-rbbnijHn7DZ6ps39myQ3cVQF1H/, /sha256-n46vPwSWuMC0W703pBofImv82Z26xo4LXymv0E9caPk/, /status of 404/];

/** `errors` collects console errors, among them React's hydration warnings, and uncaught exceptions. */
export const test = base.extend<{ errors: string[] }>({
    errors: async ({ page }, provide) => {
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (message) => {
            if (message.type() === 'error' && !EXPECTED.some((e) => e.test(message.text()))) errors.push(message.text());
        });
        await provide(errors);
    },
});

export async function expectNoSidewaysScroll(page: Page) {
    const [content, screen] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    expect(content).toBeLessThanOrEqual(screen + 1);
}

/** Every visible text on the page with less contrast than WCAG AA asks for. */
export function lowContrastTexts(page: Page) {
    return page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 1;
        const context = canvas.getContext('2d', { willReadFrequently: true })!;
        // The canvas understands every colour syntax the stylesheet can produce.
        const parse = (color: string) => {
            context.clearRect(0, 0, 1, 1);
            context.fillStyle = color;
            context.fillRect(0, 0, 1, 1);
            const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
            return [r, g, b, a / 255];
        };
        const over = (top: number[], below: number[]) =>
            [0, 1, 2].map((i) => top[i] * top[3] + below[i] * (1 - top[3])).concat(1);
        const luminance = (color: number[]) => {
            const [r, g, b] = color.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const background = (element: Element | null): number[] => {
            if (!element) return [255, 255, 255, 1];
            const own = parse(getComputedStyle(element).backgroundColor);
            return own[3] === 1 ? own : over(own, background(element.parentElement));
        };
        const failures = new Set<string>();
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
            const text = walker.currentNode.textContent?.trim();
            const element = walker.currentNode.parentElement;
            if (!text || !element || !element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
            if (element.closest('script, style, .sr-only, :disabled, [aria-disabled="true"], nextjs-portal')) continue;
            const style = getComputedStyle(element);
            const below = background(element);
            const values = [over(parse(style.color), below), below].map(luminance).sort((a, b) => b - a);
            const ratio = (values[0] + 0.05) / (values[1] + 0.05);
            const size = parseFloat(style.fontSize);
            if (ratio < (size >= 24 ? 3 : 4.5) - 0.02) failures.add(`${ratio.toFixed(2)} "${text.slice(0, 40)}"`);
        }
        return [...failures];
    });
}

export { expect };
