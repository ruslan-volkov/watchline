import { expect, type Locator, test } from '@playwright/test';

import { seedUser } from './seedUser';
import { signInOnFirstVisit } from './signIn';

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

test('the policy is one click from the question, sign-in, sign-up, the menu and the footer', async ({
  page,
}) => {
  const opens = async (where: Locator) => {
    await where.getByRole('link', { name: 'Privacy policy' }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
  };

  await page.goto('/');
  await opens(page.getByRole('region', { name: 'Share usage statistics?' }));
  await page.getByRole('button', { name: 'Refuse', exact: true }).click();
  for (const path of ['/sign-in', '/sign-up']) {
    await page.goto(path);
    await opens(page.getByRole('main'));
  }
  await page.goto('/');
  await page.getByRole('banner').getByRole('button', { name: 'Settings', exact: true }).click();
  await opens(page.getByRole('dialog', { name: 'Settings' }));
  await page.goto('/library');
  await opens(page.getByRole('contentinfo'));
});

test('a User reads the policy without being sent away', async ({ page }) => {
  const user = await seedUser('privacy');
  await signInOnFirstVisit(page, user);
  await page.getByRole('button', { name: user.username }).click();
  await page
    .getByRole('dialog', { name: user.username })
    .getByRole('link', { name: 'Privacy policy' })
    .click();

  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
});
