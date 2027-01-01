import { expect, type Locator, type Page, test } from '@playwright/test';

import { refuseStatistics, sidewaysScroll } from './pageChecks';
import { servedWithThePolicy, violations } from './policy';
import { seedUser } from './seedUser';
import { signInOnFirstVisit } from './signIn';

type Box = { x: number; y: number; width: number; height: number };

const PAGES = [
  { path: '/', name: 'Home', heading: 'Trending this week' },
  { path: '/library', name: 'Library', heading: 'Library' },
  { path: '/friends', name: 'Friends', heading: 'Friends' },
  { path: '/recommendations', name: 'Recommendations', heading: 'Recommendations' },
] as const;

const EVERY_PAGE = [
  ...PAGES.map(({ path }) => path),
  '/search?q=high%20tide',
  '/media/tv/200001',
  '/no/such/page',
  '/sign-in',
  '/sign-up',
  '/privacy',
  '/confirm',
];

const WIDTHS = [320, 390, 900, 1280];

function overlaps(a: Box | null, b: Box | null): boolean {
  if (!a || !b) return false;
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

const pill = (page: Page) => page.getByRole('banner').locator('.night');
const bottomBar = (page: Page) => page.locator('nav.fixed');

function watchGuests(page: Page): string[] {
  const guests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/auth/v1/signup')) guests.push(request.url());
  });
  return guests;
}

async function childrenOnOneLine(row: Locator): Promise<boolean> {
  return row.evaluate((element) => {
    const middle = (child: Element) => {
      const box = child.getBoundingClientRect();
      return box.top + box.height / 2;
    };
    const rowMiddle = middle(element);
    return [...element.children]
      .filter((child) => child.getBoundingClientRect().width > 0)
      .every((child) => Math.abs(middle(child) - rowMiddle) < 2);
  });
}

test('every page of the main layout opens with no session and never makes a Guest', async ({
  page,
}) => {
  const guests = watchGuests(page);
  await page.goto('/');
  await refuseStatistics(page);

  for (const { path, heading } of PAGES) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }
  await page.goto('/no/such/page');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await expect(page).toHaveURL(/\/no\/such\/page$/);

  expect(guests).toEqual([]);
  await expect(page.getByText('You’re trying Ostensibly as a guest.')).toBeHidden();
});

test('the current page is marked, with landmarks for the links, search and content', async ({
  page,
}) => {
  await page.goto('/');
  await refuseStatistics(page);

  for (const { path, name, heading } of PAGES) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    const links = page.getByRole('navigation', { name: 'Pages' });
    await expect(links).toHaveCount(1);
    await expect(links.getByRole('link', { name, exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(links.locator('[aria-current]')).toHaveCount(1);
    await expect(page.getByRole('search')).toHaveCount(1);
    await expect(page.getByRole('main')).toHaveCount(1);
    await expect(page.getByRole('contentinfo').getByRole('link')).toHaveText('Privacy policy');
  }

  await page.getByRole('link', { name: 'Ostensibly, Home' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('Friends and Recommendations say they are coming, and not found leads Home', async ({
  page,
}) => {
  const fetched: string[] = [];
  page.on('request', (request) => {
    if (/\/(rest|functions)\/v1\//.test(request.url())) fetched.push(request.url());
  });

  await page.goto('/friends');
  await expect(page.getByText('Coming to the web', { exact: true })).toBeVisible();
  await expect(page.getByText('Already on the phone app.')).toBeVisible();
  await expect(page.getByRole('main').getByRole('link')).toHaveCount(0);
  await expect(page.getByRole('main').getByRole('button')).toHaveCount(0);
  await page
    .getByRole('navigation', { name: 'Pages' })
    .getByRole('link', {
      name: 'Recommendations',
    })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Recommendations' })).toBeVisible();
  expect(fetched).toEqual([]);

  await page.goto('/media');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Back to Home' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('a signed-in User opens every page too', async ({ page }) => {
  const user = await seedUser('pages');
  await signInOnFirstVisit(page, user);
  await expect(page.getByRole('button', { name: user.username })).toBeVisible();

  for (const { path, heading } of PAGES) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }
  await page.goto('/no-such-page');
  await expect(page.getByRole('heading', { level: 1, name: 'Page not found' })).toBeVisible();
});

test('no page scrolls sideways at 320, 390, 900 and 1280px', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'the desktop run tries every width');
  await page.goto('/');
  await refuseStatistics(page);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of EVERY_PAGE) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      expect(await sidewaysScroll(page), `${path} at ${width}px`).toBeLessThanOrEqual(0);
    }
  }
});

test.describe('in French', () => {
  test.use({ locale: 'fr-FR' });

  test('the pill fits on one line at 900px', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name === 'phone', 'the pill shows from 900px');
    await page.setViewportSize({ width: 900, height: 800 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Refuser', exact: true }).click();

    const row = pill(page);
    const check = async () => {
      await expect(row.getByRole('link', { name: 'Recommandations' })).toBeVisible();
      expect(await childrenOnOneLine(row)).toBe(true);
      expect(await row.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
      const field = await page.getByRole('searchbox').boundingBox();
      expect(field?.width).toBeGreaterThanOrEqual(80);
    };
    await check();

    const user = await seedUser('pillfits', 'fr');
    await page.goto('/sign-in');
    await page.getByLabel('E-mail').fill(user.email);
    await page.getByLabel('Mot de passe').fill(user.password);
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page.getByRole('button', { name: user.username })).toBeVisible();
    await check();
  });

  test('the bottom bar holds the four names at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.goto('/');
    const bar = bottomBar(page);
    await expect(bar.getByRole('link', { name: 'Recommandations' })).toBeVisible();
    const cut = await bar
      .getByRole('link')
      .evaluateAll((links) => links.filter((link) => link.scrollWidth > link.clientWidth).length);
    expect(cut).toBe(0);
    expect(await childrenOnOneLine(pill(page))).toBe(true);
  });
});

test('toasts stay clear of the bottom bar, the Feedback panel and its button', async ({ page }) => {
  await page.goto('/');
  await refuseStatistics(page);
  const button = page.getByRole('banner').getByRole('button', { name: 'Send feedback' });
  const panel = page.getByRole('dialog', { name: 'Send feedback' });

  await button.click();
  await panel.getByRole('textbox', { name: 'Your message' }).fill('The links read well');
  await panel.getByRole('radio', { name: 'An idea' }).check();
  await panel.getByRole('button', { name: 'Send' }).click();
  const toast = page.getByRole('region', { name: 'Notifications' }).getByRole('listitem');
  await expect(toast).toBeVisible();
  await button.click();
  await expect(panel).toBeVisible();

  const shown = await toast.boundingBox();
  expect(overlaps(shown, await panel.boundingBox())).toBe(false);
  expect(overlaps(shown, await button.boundingBox())).toBe(false);
  if (await bottomBar(page).isVisible()) {
    expect(overlaps(shown, await bottomBar(page).boundingBox())).toBe(false);
    expect(overlaps(await panel.boundingBox(), await bottomBar(page).boundingBox())).toBe(false);
  }
});

test('scroll padding keeps the focus clear of the header and the bottom bar', async ({ page }) => {
  await page.goto('/');
  const padding = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return {
      top: parseFloat(style.scrollPaddingTop),
      bottom: parseFloat(style.scrollPaddingBottom),
    };
  });
  const header = await pill(page).boundingBox();
  const viewport = page.viewportSize();
  expect(header && padding.top).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0));

  const bar = bottomBar(page);
  if (await bar.isVisible()) {
    const box = await bar.boundingBox();
    expect(padding.bottom).toBeGreaterThanOrEqual((viewport?.height ?? 0) - (box?.y ?? 0));
  } else {
    expect(padding.bottom).toBe(0);
  }
});

test('the navigation, its pages and the Feedback panel open under the policy', async ({ page }) => {
  await servedWithThePolicy(page);
  for (const path of [...PAGES.map(({ path }) => path), '/no/such/page']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    expect(await violations(page), path).toEqual([]);
  }
  await page.getByRole('banner').getByRole('button', { name: 'Send feedback' }).click();
  await expect(page.getByRole('dialog', { name: 'Send feedback' })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});

test('on a phone the top row leaves on the way down and is back on the way up', async ({
  page,
}, testInfo) => {
  await page.goto('/search');
  await refuseStatistics(page);
  await expect(page.locator('[data-status="add"]').first()).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Search' });
  const scrollBy = (by: number) => page.evaluate((y) => window.scrollBy(0, y), by);

  await scrollBy(500);
  if (testInfo.project.name === 'desktop') {
    await expect(search).toBeInViewport();
    return;
  }
  await expect(search).not.toBeInViewport();
  await expect(bottomBar(page)).toBeInViewport();
  await scrollBy(-40);
  await expect(search).toBeInViewport();

  await scrollBy(200);
  await expect(search).not.toBeInViewport();
  await page.keyboard.press('/');
  await expect(search).toBeInViewport();
  await scrollBy(200);
  await expect(search).toBeInViewport();
});
