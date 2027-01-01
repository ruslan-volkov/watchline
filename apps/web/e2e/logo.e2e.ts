import { expect, type Page, test } from '@playwright/test';

import { THEMES } from '../src/account/preferences';

const onDark = 'logo-on-dark-transparent';
const onLight = 'logo-on-light-amber';
const onAubergineMark = '/symbol-eight.svg';

async function expectLogo(page: Page, file: string) {
  const logo = page.getByRole('img', { name: 'Ostensibly' });
  await expect(logo).toHaveCount(1);
  await expect(logo).toHaveAttribute('src', `/${file}.svg`);
  await expect
    .poll(() => logo.evaluate((image) => (image as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
}

for (const browser of ['light', 'dark'] as const) {
  for (const app of THEMES) {
    const shown = app === 'system' ? browser : app;

    test(`the logo is drawn for ${shown}, and on the aubergine pill: browser ${browser}, app ${app}`, async ({
      page,
    }, testInfo) => {
      await page.emulateMedia({ colorScheme: browser });
      await page.addInitScript((theme) => localStorage.setItem('watchline-theme', theme), app);

      for (const path of ['/sign-in', '/sign-up']) {
        await page.goto(path);
        await expect(page).toHaveTitle('Ostensibly');
        await expectLogo(page, shown === 'dark' ? onDark : onLight);
      }

      await page.goto('/');
      await expect(page.getByRole('searchbox', { name: 'Search' })).toBeVisible();
      const brand = page.getByRole('link', { name: 'Ostensibly, Home' }).locator('img:visible');
      await expect(brand).toHaveAttribute(
        'src',
        testInfo.project.name === 'phone' ? onAubergineMark : `/${onDark}-small.svg`,
      );
      await expect
        .poll(() => brand.evaluate((image) => (image as HTMLImageElement).naturalWidth))
        .toBeGreaterThan(0);
    });
  }
}
