import { expect, test as setup } from '@playwright/test';
import { AUTH_FILE, hasLogin } from './helpers';

setup('sign in', async ({ page }) => {
    setup.skip(!hasLogin, 'Set E2E_TEST_EMAIL and E2E_TEST_PASSWORD to test the signed-in screens');
    await page.goto('/auth/sign-in');
    await page.getByLabel('Email').fill(process.env.E2E_TEST_EMAIL!);
    await page.getByLabel('Password', { exact: true }).fill(process.env.E2E_TEST_PASSWORD!);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await page.context().storageState({ path: AUTH_FILE });
});
