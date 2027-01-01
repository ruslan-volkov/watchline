import { expect, test } from '@playwright/test';

import { answerLater, pickStatusOnMedia } from './mediaPage';
import { ACCOUNT_SETUP_URL } from './pageChecks';
import { searchHighTide } from './searchHighTide';

test('a Guest Tracks a Series, signs up, and finds it with its Status', async ({
  page,
}, testInfo) => {
  const username = `guest${testInfo.project.name}${Date.now() % 1_000_000}`;
  const banner = page.getByText('You’re trying Ostensibly as a guest.');
  const watching = page.getByRole('combobox', { name: 'Status of High Tide' });

  await page.goto('/');
  await page.getByRole('button', { name: 'Refuse', exact: true }).click();
  await (await searchHighTide(page)).click();
  await pickStatusOnMedia(page, 'High Tide', 'Watching');
  await answerLater(page);
  await expect(banner).toBeVisible();

  await page.getByRole('button', { name: 'Guest' }).click();
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(banner).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/dark/);

  await page
    .getByRole('complementary')
    .filter({ has: banner })
    .getByRole('link', { name: 'Create an account' })
    .click();
  await expect(page.getByText('Your trial list is kept')).toBeVisible();
  await page.getByLabel('Email').fill(`${username}@test.local`);
  await page.getByLabel('Password').fill('test-password-123');
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page).toHaveURL(ACCOUNT_SETUP_URL);
  await page.getByLabel('Username').fill(username);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: username })).toBeVisible();
  await expect(banner).toBeHidden();

  await (await searchHighTide(page)).click();
  await expect(watching).toHaveText('Watching');

  await page.reload();
  await expect(watching).toHaveText('Watching');
  await expect(page.getByRole('button', { name: username })).toBeVisible();
  await expect(banner).toBeHidden();
  await page.evaluate("localStorage.removeItem('watchline-theme')");
  await page.reload();
  await expect(page.getByRole('button', { name: username })).toBeVisible();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('a Guest changes the Language, and it holds through a reload', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Refuse', exact: true }).click();
  await (await searchHighTide(page)).click();
  await pickStatusOnMedia(page, 'High Tide', 'Plan to watch');

  await page.getByRole('button', { name: 'Guest' }).click();
  await page.getByRole('radio', { name: 'Français' }).click();
  await expect(page.getByRole('radio', { name: 'Français' })).toBeChecked();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');

  await page.reload();
  await expect(page.getByRole('button', { name: 'Invité' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
});
