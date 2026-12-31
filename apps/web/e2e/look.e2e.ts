import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

import { localStack } from './localStack';

const outlineButtonInTheDark = 'dark:bg-input/30';
const transparent = 'rgba(0, 0, 0, 0)';

const builtPolicy = () => {
  const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const policy: string = vercel.headers[0].headers.find(
    (header: { key: string }) => header.key === 'Content-Security-Policy',
  ).value;
  return policy
    .replace('; upgrade-insecure-requests', '')
    .replace('connect-src', `connect-src ${localStack().apiUrl}`);
};

async function servedWithThePolicy(page: Page) {
  const policy = builtPolicy();
  await page.route(
    (url) => !url.pathname.includes('.'),
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'content-security-policy': policy },
      });
    },
  );
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { cspViolations: seen });
    document.addEventListener('securitypolicyviolation', (event) => {
      seen.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
}

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);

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
