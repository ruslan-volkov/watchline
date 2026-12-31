import { expect, type Page, test } from '@playwright/test';

async function answer404ForBundle(page: Page, times: number): Promise<() => number> {
  let asked = 0;
  await page.route('**/assets/index-*.js', (route) => {
    asked++;
    return asked <= times ? route.fulfill({ status: 404, body: '' }) : route.continue();
  });
  return () => asked;
}

test('a page whose script is gone reloads itself once and opens, keeping its address', async ({
  page,
}) => {
  const asked = await answer404ForBundle(page, 1);

  await page.goto('/sign-in#kept');

  await expect(page.getByLabel('Email')).toBeVisible();
  expect(new URL(page.url()).hash).toBe('#kept');
  expect(asked()).toBe(2);
});

test('a script that stays gone says so, and Reload opens the page once it is back', async ({
  page,
}) => {
  const asked = await answer404ForBundle(page, 2);

  await page.goto('/sign-in');

  await expect(page.getByRole('alert')).toContainText('Ostensibly couldn’t open');
  expect(asked()).toBe(2);
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(page.getByLabel('Email')).toBeVisible();
});

test.describe('in French', () => {
  test.use({ locale: 'fr-FR' });

  test('the failure is told in French', async ({ page }) => {
    await answer404ForBundle(page, 2);

    await page.goto('/sign-in');

    await expect(page.getByRole('button', { name: 'Recharger' })).toBeVisible();
  });
});
