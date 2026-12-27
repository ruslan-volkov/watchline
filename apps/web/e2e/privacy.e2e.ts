import { expect, test } from '@playwright/test';

import { seedUser } from './seedUser';

test('the privacy policy opens with no session, in the language asked for', async ({ page }) => {
  await page.goto('/privacy');
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
  await expect(page.getByRole('main')).toHaveAttribute('lang', 'en');

  await page.getByRole('link', { name: 'Lire en français' }).click();

  await expect(
    page.getByRole('heading', { level: 1, name: 'Politique de confidentialité' }),
  ).toBeVisible();
  await expect(page.getByRole('main')).toHaveAttribute('lang', 'fr');
});

test('a link to account deletion lands on its section', async ({ page }) => {
  await page.goto('/privacy?lang=en#delete-account');

  await expect(
    page.getByRole('heading', { name: 'Deleting your Ostensibly account' }),
  ).toBeInViewport({ ratio: 1 });
});

test('the policy is one click from the question, sign-in, sign-up and the menu', async ({
  page,
}) => {
  const link = page.getByRole('link', { name: 'Privacy policy' });
  const opens = async () => {
    await link.click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
  };

  await page.goto('/');
  await opens();
  await page.getByRole('button', { name: 'Refuse', exact: true }).click();
  for (const path of ['/sign-in', '/sign-up']) {
    await page.goto(path);
    await opens();
  }
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Settings', exact: true }).click();
  await opens();
});

test('a User reads the policy without being sent away', async ({ page }) => {
  const user = await seedUser('privacy');
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Refuse', exact: true }).click();
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: user.username }).click();
  await page.getByRole('link', { name: 'Privacy policy' }).click();

  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
});
