import { expect, type Page, test } from '@playwright/test';

import { sidewaysScroll } from './pageChecks';
import { answerLater } from './mediaPage';
import { pressRoundMark } from './roundMark';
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
  await answerLater(page);
  await track(page, 'comet', 'Comet', 'Plan to watch');

  await page
    .getByRole('navigation', { name: 'Pages' })
    .getByRole('link', { name: 'Library', exact: true })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-size', '26px');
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

async function openLibrary(page: Page, view?: string) {
  await page
    .getByRole('navigation', { name: 'Pages' })
    .getByRole('link', { name: 'Library', exact: true })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
  if (view) await page.getByRole('tab', { name: new RegExp(`^${view}`) }).click();
}

const titleItem = (page: Page, title: string) =>
  page.locator('[data-layout] > li').filter({ hasText: title });

test('change a Status, Pause and Remove from the Library, then Undo', async ({
  page,
}, testInfo) => {
  await servedWithThePolicy(page);
  const user = await seedUser(`libraryacts${testInfo.project.name}`);
  await signInOnFirstVisit(page, user);
  await expect(page.getByRole('button', { name: user.username })).toBeVisible();

  await track(page, 'high tide', 'High Tide', 'Watching');
  await answerLater(page);
  await track(page, 'comet', 'Comet', 'Watching');
  await openLibrary(page);
  await expect(tab(page, 'Now watching', '2 titles')).toBeVisible();

  if (testInfo.project.name === 'phone') {
    await page.getByRole('button', { name: 'Rows' }).click();
    await page.getByRole('button', { name: 'More for Comet' }).click();
    await page.getByRole('menuitem', { name: 'Move to Dropped' }).click();
  } else {
    const status = page.getByRole('combobox', { name: 'Status of Comet' });
    await status.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('option', { name: 'Watching' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('option', { name: 'Dropped' })).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(page.getByRole('status')).toHaveText('Moved to Dropped');
  await expect(tab(page, 'Now watching', '1 title')).toBeVisible();
  await expect(tab(page, 'Dropped', '1 title')).toBeVisible();
  await expect(titleItem(page, 'Comet')).toHaveCount(0);

  const more = page.getByRole('button', { name: 'More for High Tide' });
  await more.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem').first()).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('menuitem', { name: 'Remove from my lists' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(page.getByRole('menuitem', { name: 'Pause' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toHaveText('High Tide paused');
  await expect(tab(page, 'Paused', '1 title')).toBeVisible();
  await expect(page.getByText('Nothing in progress.', { exact: false })).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: 'Now watching' })).toBeFocused();

  await tab(page, 'Everything', '2 titles').click();
  await expect(titleItem(page, 'High Tide')).toContainText('Paused');
  await page.getByRole('button', { name: 'More for High Tide' }).click();
  if (testInfo.project.name === 'desktop') {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await expect
        .poll(() => sidewaysScroll(page), `Library's menu at ${width}px`)
        .toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
  }
  await page.getByRole('menuitem', { name: 'Remove from my lists' }).click();
  const toasts = page.getByRole('region', { name: 'Notifications' });
  await expect(toasts.getByText('Removed from your lists')).toBeVisible();
  await expect(tab(page, 'Everything', '1 title')).toBeVisible();
  await expect(tab(page, 'Paused', '0 titles')).toBeVisible();
  await expect(titleItem(page, 'High Tide')).toHaveCount(0);

  await toasts.getByRole('button', { name: 'Undo' }).click();
  await expect(titleItem(page, 'High Tide')).toBeVisible();
  await expect(tab(page, 'Everything', '2 titles')).toBeVisible();
  await expect(tab(page, 'Paused', '1 title')).toBeVisible();

  await page.reload();
  await expect(tab(page, 'Everything', '2 titles')).toBeVisible();
  if (testInfo.project.name === 'desktop') {
    await page.getByRole('button', { name: 'Rows' }).click();
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      expect(await sidewaysScroll(page), `Library's rows at ${width}px`).toBeLessThanOrEqual(0);
    }
  }
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('Mark the Next Episode from Now watching, then Undo', async ({ page }, testInfo) => {
  await servedWithThePolicy(page);
  const user = await seedUser(`librarymark${testInfo.project.name}`);
  await signInOnFirstVisit(page, user);
  await expect(page.getByRole('button', { name: user.username })).toBeVisible();

  await track(page, 'high tide', 'High Tide', 'Watching');
  await answerLater(page);
  await openLibrary(page);

  const highTide = titleItem(page, 'High Tide');
  const toasts = await pressRoundMark(
    page,
    highTide.getByRole('button', { name: 'Mark S1 E1' }),
    'High Tide S1 E1 watched',
  );
  await expect(page.getByRole('status')).toHaveText('High Tide S1 E1 watched');
  await expect(highTide.getByText('S1 · 1/8')).toBeVisible();
  await expect(highTide.getByRole('button', { name: 'Mark S1 E2' })).toBeVisible();

  await toasts.getByRole('button', { name: 'Undo' }).click();
  await expect(toasts.getByText('High Tide S1 E1 watched')).toBeHidden();
  await expect(highTide.getByText('S1 · 0/8')).toBeVisible();
  await expect(highTide.getByRole('button', { name: 'Mark S1 E1' })).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('on a phone, the Library starts with titles and keeps the chosen view in sight', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'only the phone layout');
  const user = await seedUser('libraryphone');
  await signInOnFirstVisit(page, user);
  await track(page, 'high tide', 'High Tide', 'Watching');
  await answerLater(page);
  await openLibrary(page);

  await expect(titleItem(page, 'High Tide')).toBeVisible();
  expect((await titleItem(page, 'High Tide').boundingBox())?.y).toBeLessThan(330);

  await page.goto('/library?view=everything');
  await expect(tab(page, 'Everything', '1 title')).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('tab', { name: /^Now watching/ })).not.toBeInViewport({ ratio: 1 });

  await page.getByRole('button', { name: 'Show as rows' }).click();
  await expect(page.getByRole('button', { name: 'Show as posters' })).toBeFocused();
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);
});
