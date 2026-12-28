import { expect, test } from '@playwright/test';

import { searchHighTide } from './searchHighTide';

test('a Guest Tracks a Series, signs up, and finds it with its Status', async ({
  page,
}, testInfo) => {
  const username = `guest${testInfo.project.name}${Date.now() % 1_000_000}`;
  const banner = page.getByText('You’re trying Ostensibly as a guest.');
  const watching = page.getByRole('button', { name: 'Watching' });

  await page.goto('/');
  await page.getByRole('button', { name: 'Refuse', exact: true }).click();
  await (await searchHighTide(page)).click();
  await watching.click();
  await expect(watching).toHaveAttribute('aria-pressed', 'true');
  await expect(banner).toBeVisible();

  await page
    .getByRole('complementary')
    .filter({ has: banner })
    .getByRole('link', { name: 'Create an account' })
    .click();
  await expect(page.getByText('Your trial list is kept')).toBeVisible();
  await page.getByLabel('Email').fill(`${username}@test.local`);
  await page.getByLabel('Password').fill('test-password-123');
  const sessionRefreshed = page.waitForResponse((response) =>
    response.url().includes('grant_type=refresh_token'),
  );
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page).toHaveURL(/\/account-setup$/);
  expect((await sessionRefreshed).ok()).toBe(true);
  await page.getByLabel('Username').fill(username);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: username })).toBeVisible();
  await expect(banner).toBeHidden();

  await (await searchHighTide(page)).click();
  await expect(watching).toHaveAttribute('aria-pressed', 'true');

  await page.reload();
  await expect(watching).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: username })).toBeVisible();
  await expect(banner).toBeHidden();
});
