import { expect, type Page, test } from '@playwright/test';

import { refuseStatistics, sidewaysScroll } from './pageChecks';
import { answerLater } from './mediaPage';
import { searchHighTide } from './searchHighTide';
import { seedUser } from './seedUser';
import { signInOnFirstVisit } from './signIn';

const searchField = (page: Page) => page.getByRole('searchbox', { name: 'Search' });

async function slashFromThePage(page: Page) {
  await page.getByRole('heading', { level: 1 }).click();
  await page.keyboard.press('/');
}

test('turn off "Keyboard shortcuts", reload, and `/` no longer moves the focus', async ({
  page,
}) => {
  await page.goto('/');
  await refuseStatistics(page);
  await expect(searchField(page)).toHaveAttribute('aria-keyshortcuts', '/');
  await slashFromThePage(page);
  await expect(searchField(page)).toBeFocused();

  await page.getByRole('button', { name: 'Settings' }).click();
  const shortcuts = page.getByRole('checkbox', { name: 'Keyboard shortcuts' });
  await expect(shortcuts).toBeChecked();
  await shortcuts.uncheck();
  await page.keyboard.press('Escape');
  await page.reload();

  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(searchField(page)).not.toHaveAttribute('aria-keyshortcuts', /./);
  await expect(page.locator('[data-search-hint]')).toHaveCount(0);
  await slashFromThePage(page);
  await expect(searchField(page)).not.toBeFocused();

  const result = await searchHighTide(page);
  await expect(result).toBeVisible();
  await searchField(page).focus();
  await page.keyboard.press('ArrowDown');
  await expect(result).toBeFocused();
});

test('"Keyboard shortcuts" stays off after a sign-out', async ({ page }, testInfo) => {
  const user = await seedUser(`shortcuts${testInfo.project.name}`);
  await signInOnFirstVisit(page, user);
  await page.getByRole('button', { name: user.username }).click();
  await page.getByRole('checkbox', { name: 'Keyboard shortcuts' }).uncheck();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: user.username })).toBeHidden();

  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('checkbox', { name: 'Keyboard shortcuts' })).not.toBeChecked();
});

test('a tracked result keeps its Status and Remove without sideways scroll', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'the desktop run resizes to every width');
  const user = await seedUser(`widths${testInfo.project.name}`);
  await signInOnFirstVisit(page, user);
  await expect(await searchHighTide(page)).toBeVisible();
  await page.getByRole('combobox', { name: 'Track High Tide as…' }).click();
  await page.getByRole('option', { name: 'Watching' }).click();
  const status = page.getByRole('combobox', { name: 'Status of High Tide' });
  await expect(status).toHaveText('Watching');
  await answerLater(page);

  for (const width of [320, 390, 900, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(status).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Remove High Tide from your lists' }),
    ).toBeVisible();
    expect(await sidewaysScroll(page), `search at ${width}px`).toBeLessThanOrEqual(0);
    await page.goto('/search');
    await expect(page.locator('[data-status="add"]').first()).toBeVisible();
    expect(await sidewaysScroll(page), `trending at ${width}px`).toBeLessThanOrEqual(0);
    await page.goBack();
  }
});
