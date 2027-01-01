import { expect, type Page, test } from '@playwright/test';

import { webColorTokens } from '@watchline/tokens';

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

const looks = [
  {
    chosen: 'dark',
    browser: 'light',
    colors: webColorTokens.dark,
    logo: 'logo-on-dark-transparent-small',
  },
  {
    chosen: 'light',
    browser: 'dark',
    colors: webColorTokens.light,
    logo: 'logo-on-light-amber-small',
  },
  {
    chosen: null,
    browser: 'dark',
    colors: webColorTokens.dark,
    logo: 'logo-on-dark-transparent-small',
  },
] as const;

function rgb(hex: string): string {
  const [red, green, blue] = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${red}, ${green}, ${blue})`;
}

for (const { chosen, browser, colors, logo } of looks) {
  test(`with its stylesheet gone too, the failure keeps the theme: app ${chosen}, browser ${browser}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: browser });
    await page.addInitScript((theme) => {
      if (theme) localStorage.setItem('watchline-theme', theme);
    }, chosen);
    await page.route('**/assets/*.css', (route) => route.fulfill({ status: 404, body: '' }));
    await answer404ForBundle(page, 2);

    await page.goto('/sign-in');

    const image = page.getByRole('img', { name: 'Ostensibly' });
    await expect(image).toHaveAttribute('src', `/${logo}.svg`);
    await expect
      .poll(() => image.evaluate((shown) => (shown as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.locator('body')).toHaveCSS('background-color', rgb(colors.background));
    await expect(page.getByRole('heading')).toHaveCSS('color', rgb(colors.foreground));
    await expect(page.getByText('Check your connection')).toHaveCSS(
      'color',
      rgb(colors.mutedForeground),
    );
    await expect(page.getByRole('button', { name: 'Reload' })).toHaveCSS(
      'border-top-color',
      rgb(colors.input),
    );
  });
}
