import { expect, rootStyle, savedTheme, saveTheme, test } from './helpers';

test.beforeEach(async ({ page }) => {
    await saveTheme(page, { mode: 'dark', preset: 'neutral' });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
});

const openThemes = async (page: import('@playwright/test').Page) => {
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('combobox')).toBeFocused();
    await page.keyboard.type('color theme');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('option', { name: 'Nord' })).toBeVisible();
};

const pointAt = async (page: import('@playwright/test').Page, name: string) => {
    for (let i = 0; i < 12; i++) {
        if (await page.locator('[role=option][data-active="true"]', { hasText: name }).count()) return;
        await page.keyboard.press('ArrowDown');
    }
    throw new Error(`${name} was never highlighted`);
};

test('the palette is opaque and gives focus back', async ({ page }) => {
    const opener = page.getByRole('link', { name: 'Sign in' });
    await opener.focus();
    await page.keyboard.press('Control+k');
    const palette = page.getByRole('dialog');
    await expect(page.getByRole('combobox')).toBeFocused();
    const background = await palette.evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(background).toBe('rgb(27, 27, 29)');
    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();
    await expect(opener).toBeFocused();
});

test('a theme preview is dropped with Escape and kept with Enter', async ({ page }) => {
    await openThemes(page);
    await pointAt(page, 'Nord');
    await expect.poll(() => rootStyle(page, '--surface-0')).toBe('#1C2028');
    expect((await savedTheme(page)).preset).toBe('neutral');
    await page.keyboard.press('Escape');
    await expect.poll(() => rootStyle(page, '--surface-0')).toBe('#0F0F10');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    await openThemes(page);
    await pointAt(page, 'Catppuccin');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await savedTheme(page)).preset).toBe('catppuccin');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'catppuccin');
});

test('keys and pointer share one highlighted row', async ({ page, isMobile }) => {
    test.skip(isMobile, 'needs a mouse');
    await page.keyboard.press('Control+k');
    const active = page.locator('[role=option][data-active="true"]');
    const options = page.getByRole('option');
    await expect(active).toHaveCount(1);
    for (const row of [3, 1, 4]) {
        const box = (await options.nth(row).boundingBox())!;
        // Two steps: a row that slides under a resting pointer must not count as pointing.
        await page.mouse.move(box.x + 60, box.y + box.height / 2);
        await page.mouse.move(box.x + 64, box.y + box.height / 2);
        await expect(options.nth(row)).toHaveAttribute('data-active', 'true');
        await page.keyboard.press('ArrowDown');
        await expect(active).toHaveCount(1);
        await expect(options.nth(row + 1)).toHaveAttribute('data-active', 'true');
    }
});

test('reduced motion switches the colour fade off', async ({ page }) => {
    const duration = () => page.evaluate(() => {
        document.documentElement.dataset.themeTransition = 'true';
        return getComputedStyle(document.documentElement).transitionDuration.split(',')[0];
    });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await duration()).toBe('0.18s');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await duration()).toBe('0s');
});

test('the theme editor recolours the page behind it and Cancel undoes it', async ({ page }) => {
    const opener = page.getByRole('link', { name: 'Sign in' });
    await opener.focus();
    await openThemes(page);
    await page.getByRole('option', { name: /New custom theme/ }).click();
    const editor = page.getByRole('dialog');
    await expect(editor).toBeVisible();
    await expect(page.locator('.diri-overlay')).toHaveCount(0);

    const dot = editor.getByRole('slider').first();
    const box = (await dot.boundingBox())!;
    const before = await rootStyle(page, '--surface-1');
    const seen = new Set<string>();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    for (let step = 1; step <= 6; step++) {
        await page.mouse.move(box.x + box.width / 2 - step * 12, box.y + box.height / 2 + step * 4);
        await page.waitForTimeout(30);
        seen.add(await rootStyle(page, '--surface-1'));
    }
    await page.mouse.up();
    expect(seen.size).toBeGreaterThan(3);
    expect(seen).not.toContain(before);

    // The shortcut changes only the edit, so Cancel takes it back as well.
    await page.keyboard.press('Control+Shift+l');
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');

    await editor.getByRole('button', { name: 'Cancel' }).click();
    await expect(editor).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
    await expect.poll(() => rootStyle(page, '--surface-1')).toBe('#161617');
    expect((await savedTheme(page)).customThemes ?? []).toEqual([]);
});
