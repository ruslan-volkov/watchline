import { expect, type Page, test } from '@playwright/test';

import { sidewaysScroll } from './pageChecks';
import { servedWithThePolicy, violations } from './policy';
import { seedUser } from './seedUser';
import { signInOnFirstVisit } from './signIn';

const WIDTHS = [320, 390, 900, 1280];

async function track(page: Page, search: string, title: string, status: string) {
  await page.getByRole('searchbox', { name: 'Search' }).fill(search);
  await expect(page).toHaveURL(new RegExp(`/search\\?q=${search.replace(' ', '(%20|\\+)')}$`));
  await page.getByRole('combobox', { name: `Add ${title} as…` }).click();
  await page.getByRole('option', { name: status, exact: true }).click();
  await expect(page.getByRole('combobox', { name: `Status of ${title}` })).toHaveText(status);
}

const tab = (page: Page, view: string, count: string) =>
  page.getByRole('tab', { name: new RegExp(`^${view} ?, ${count}$`) });

async function expectSeriesAndCounts(page: Page) {
  await expect(page).toHaveURL(/\/library\?type=tv$/);
  await expect(tab(page, 'Now watching', '1 title')).toHaveAttribute('aria-selected', 'true');
  await expect(tab(page, 'Everything', '1 title')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Series', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
}

test('filter the Library to Series, change view, and the filter and counts hold through Back and reload', async ({
  page,
}, testInfo) => {
  await servedWithThePolicy(page);
  const user = await seedUser(`library${testInfo.project.name}`);
  await signInOnFirstVisit(page, user);
  await expect(page.getByRole('button', { name: user.username })).toBeVisible();

  await track(page, 'high tide', 'High Tide', 'Watching');
  await track(page, 'comet', 'Comet', 'Plan to watch');

  await page
    .getByRole('navigation', { name: 'Pages' })
    .getByRole('link', { name: 'Library', exact: true })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  expect(
    await page.getByRole('heading', { level: 1 }).evaluate((h1) => getComputedStyle(h1).fontSize),
  ).toBe('26px');
  await expect(tab(page, 'Everything', '2 titles')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Season 1: 0 of 8 episodes watched' })).toBeVisible();
  await expect(page.getByText('S1 · 0/8')).toBeVisible();

  await page.getByRole('button', { name: 'Series', exact: true }).click();
  await expectSeriesAndCounts(page);

  await tab(page, 'Plan to watch', '0 titles').click();
  await expect(page).toHaveURL(/\/library\?view=plan&type=tv$/);
  await expect(page.getByText('No series in “Plan to watch”.')).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('0 titles shown');

  await page.goBack();
  await expectSeriesAndCounts(page);
  await page.reload();
  await expectSeriesAndCounts(page);

  await page.goForward();
  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(page).toHaveURL(/\/library\?view=plan$/);
  await expect(page.getByRole('link', { name: /Comet/ })).toBeVisible();

  await page.getByRole('button', { name: 'Rows' }).click();
  await expect(page).toHaveURL(/\/library\?view=plan&as=rows$/);
  const poster = page.locator('[data-layout="rows"] li').first().locator('a > :first-child');
  expect((await poster.boundingBox())?.width).toBe(48);

  const sortBy = page.getByRole('combobox', { name: 'Sort by' });
  await sortBy.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Last change' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/library\?view=plan&sort=title&as=rows$/);
  await expect(sortBy).toHaveText(/Title/);

  await page.goto('/library?view=lists&type=anime&sort=progress&as=table');
  await expect(tab(page, 'Now watching', '1 title')).toHaveAttribute('aria-selected', 'true');

  if (testInfo.project.name === 'desktop') {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      expect(await sidewaysScroll(page), `Library at ${width}px`).toBeLessThanOrEqual(0);
    }
  }
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});
