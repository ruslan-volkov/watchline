import { expect, type Page, test } from '@playwright/test';

import { servedWithThePolicy, violations } from './policy';

const outlineButtonInTheDark = 'dark:bg-input/30';
const transparent = 'rgba(0, 0, 0, 0)';

async function darkDetail(page: Page) {
  return page.evaluate((className) => {
    const probe = document.createElement('button');
    probe.className = className;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, outlineButtonInTheDark);
}

for (const [theme, shown] of [
  ['system', 'shows'],
  ['light', 'hides'],
] as const) {
  test(`on a dark computer, app theme ${theme} ${shown} a copied component's dark details`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript((chosen) => localStorage.setItem('watchline-theme', chosen), theme);

    await page.goto('/sign-in');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    if (shown === 'shows') {
      await expect.poll(() => darkDetail(page)).not.toBe(transparent);
    } else {
      await expect.poll(() => darkDetail(page)).toBe(transparent);
    }
  });
}

test('the fonts come from our own build, under the policy as it ships', async ({ page }) => {
  const fontHosts = new Set<string>();
  page.on('request', (request) => {
    if (request.resourceType() === 'font') fontHosts.add(new URL(request.url()).origin);
  });
  await servedWithThePolicy(page);

  for (const path of ['/sign-in', '/']) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect
      .poll(() =>
        page.evaluate(() => document.fonts.check('16px "Figtree Variable"', 'Ostensibly')),
      )
      .toBe(true);
    expect(await violations(page)).toEqual([]);
  }

  const ownOrigin = new URL(page.url()).origin;
  expect(fontHosts.size).toBeGreaterThan(0);
  expect([...fontHosts]).toEqual([ownOrigin]);
});
