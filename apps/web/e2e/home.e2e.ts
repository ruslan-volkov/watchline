import { expect, type Page, test } from '@playwright/test';

import { answerLater, lastWatchedQuestion } from './mediaPage';
import { refuseStatistics, sidewaysScroll } from './pageChecks';
import { pressRoundMark } from './roundMark';
import { servedWithThePolicy, violations } from './policy';
import { HIGH_TIDE_PAGE, searchHighTide } from './searchHighTide';
import { seedUser } from './seedUser';
import { signInOnFirstVisit } from './signIn';

const WIDTHS = [320, 390, 900, 1280];

async function pickWithKeys(page: Page, name: string, presses: number) {
  const add = page.getByRole('combobox', { name });
  await add.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Plan to watch' })).toBeFocused();
  for (let n = 0; n < presses; n += 1) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
}

async function expectOneTitleAt26px(page: Page) {
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('font-size', '26px');
}

test('Track a Series from search, pick the last Episode watched, and see it on Home with its Next Episode', async ({
  page,
}, testInfo) => {
  await servedWithThePolicy(page);
  const user = await seedUser(`home${testInfo.project.name}`);
  await signInOnFirstVisit(page, user);
  await expect(page.getByRole('button', { name: user.username })).toBeVisible();

  await searchHighTide(page);
  await pickWithKeys(page, 'Track High Tide as…', 1);
  const status = page.getByRole('combobox', { name: 'Status of High Tide' });
  await expect(status).toHaveText('Watching');

  const asked = lastWatchedQuestion(page);
  await expect(asked).toContainText('High Tide');
  await expect(asked.getByRole('button', { name: 'Close' })).toBeFocused();
  expect(await violations(page)).toEqual([]);
  const confirm = asked.getByRole('button', { name: /^(Pick an episode|Mark up to)/ });
  await expect(confirm).toHaveText('Pick an episode');
  await expect(confirm).toBeDisabled();
  await asked.getByRole('button', { name: /^E2 ?Undertow/ }).press('Enter');
  await expect(confirm).toHaveText('Mark up to S1 E2');
  await confirm.press('Enter');
  await expect(asked).toBeHidden();
  await expect(
    page.getByRole('region', { name: 'Notifications' }).getByText('2 episodes marked watched'),
  ).toBeVisible();
  await expect(status).toBeFocused();

  await page
    .getByRole('navigation', { name: 'Pages' })
    .getByRole('link', { name: 'Home', exact: true })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expectOneTitleAt26px(page);

  const catchUp = page.getByRole('complementary', { name: /^Catch up/ });
  const highTide = catchUp.getByRole('listitem').filter({ hasText: 'High Tide' });
  await expect(highTide).toContainText('S1E3 · Bilge');
  await expect(
    highTide.getByRole('img', { name: 'Season 1: 2 of 8 episodes watched' }),
  ).toBeVisible();
  await expect(highTide).toContainText('2/8');
  await highTide.getByRole('link').click();
  await expect(page).toHaveURL(HIGH_TIDE_PAGE);

  await page.goBack();
  await expect(catchUp).toBeVisible();
  if (testInfo.project.name === 'desktop') {
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      expect(await sidewaysScroll(page), `Home at ${width}px`).toBeLessThanOrEqual(0);
    }
  }
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('Mark from Home, then Undo from the toast, which stays while it holds the focus', async ({
  page,
}, testInfo) => {
  await page.clock.install();
  await servedWithThePolicy(page);
  const user = await seedUser(`homemark${testInfo.project.name}`);
  await signInOnFirstVisit(page, user);
  await expect(page.getByRole('button', { name: user.username })).toBeVisible();

  await searchHighTide(page);
  await pickWithKeys(page, 'Track High Tide as…', 1);
  await expect(page.getByRole('combobox', { name: 'Status of High Tide' })).toHaveText('Watching');
  await answerLater(page);
  await page
    .getByRole('navigation', { name: 'Pages' })
    .getByRole('link', { name: 'Home', exact: true })
    .click();

  const catchUp = page.getByRole('complementary', { name: /^Catch up/ });
  const highTide = catchUp.getByRole('listitem').filter({ hasText: 'High Tide' });
  const toasts = await pressRoundMark(
    page,
    highTide.getByRole('button', { name: 'Mark S1 E1' }),
    'High Tide S1 E1 watched',
  );
  await expect(highTide).toContainText('S1E2');
  await expect(page.getByRole('status')).toHaveText('High Tide S1 E1 watched');

  const undo = toasts.getByRole('button', { name: 'Undo' });
  await undo.focus();
  await page.clock.fastForward(10_000);
  await expect(toasts.getByText('High Tide S1 E1 watched')).toBeVisible();

  await page.keyboard.press('Enter');
  await expect(toasts.getByText('High Tide S1 E1 watched')).toBeHidden();
  await expect(highTide.getByRole('button', { name: 'Mark S1 E1' })).toBeVisible();
  await expect(highTide).toContainText('S1E1 · The Shore');
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('an empty Home for a visitor with no session, and Adding a Trending title from it', async ({
  page,
}) => {
  await servedWithThePolicy(page);
  const guests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/auth/v1/signup')) guests.push(request.url());
  });

  await page.goto('/');
  await refuseStatistics(page);
  await expect(page.getByRole('heading', { level: 1, name: 'Trending this week' })).toBeVisible();
  await expectOneTitleAt26px(page);
  await expect(
    page
      .getByRole('main')
      .getByText('Add what you’re watching, and this page fills with what’s next.'),
  ).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Track Echoes of Silence as…' })).toHaveText(
    'Track',
  );
  expect(guests).toEqual([]);

  await pickWithKeys(page, 'Track Echoes of Silence as…', 0);

  await expect(page.getByRole('combobox', { name: 'Status of Echoes of Silence' })).toBeFocused();
  await expect(page.getByText('You’re tracking Echoes of Silence')).toBeVisible();
  await pickWithKeys(page, 'Track Comet as…', 0);
  await expect(page.getByText('You’re tracking 2 titles')).toBeVisible();
  expect(await violations(page)).toEqual([]);

  await page.getByRole('button', { name: 'See my Home' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Today/ })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: /^Today/ })).toBeFocused();
  await expect(page.getByRole('link', { name: 'Echoes of Silence, Out today' })).toBeVisible();
  await expect(page.getByText('You’re trying Ostensibly as a guest.')).toBeVisible();
  expect(guests).toHaveLength(1);
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('switch Home to months with the keyboard, reload, and still see them', async ({
  page,
}, testInfo) => {
  await servedWithThePolicy(page);
  await page.goto('/');
  await refuseStatistics(page);
  await pickWithKeys(page, 'Track Echoes of Silence as…', 0);
  await page.getByRole('button', { name: 'See my Home' }).click();
  await expect(page.getByRole('link', { name: 'Echoes of Silence, Out today' })).toBeVisible();

  const months = page.getByRole('group', { name: 'Show Home as' }).getByRole('button', {
    name: 'Months',
  });
  await months.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/\?view=month$/);
  await expect(months).toHaveAttribute('aria-pressed', 'true');
  await expect(months).toBeFocused();
  await expect(page.getByRole('status')).toHaveText('Home by month');

  const poster = page
    .getByRole('link', { name: /^Echoes of Silence, Movie, / })
    .filter({ visible: true });
  const desktop = testInfo.project.name === 'desktop';
  for (const reloaded of [false, true]) {
    if (reloaded) await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: /^Month by month/ })).toBeVisible();
    await expectOneTitleAt26px(page);
    await expect(poster).toBeVisible();
    await expect(page.getByRole('button', { name: 'Six months on' })).toBeVisible({
      visible: desktop,
    });
  }
  await expect(page.getByRole('complementary', { name: /^Catch up/ })).toHaveCount(0);

  if (desktop) {
    const on = page.getByRole('button', { name: 'Six months on' });
    await on.focus();
    await page.keyboard.press('Enter');
    await expect(poster).toBeHidden();
    await page.getByRole('button', { name: 'Six months back' }).press('Enter');
    await expect(poster).toBeVisible();
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      expect(await sidewaysScroll(page), `Home by month at ${width}px`).toBeLessThanOrEqual(0);
    }
  }

  await page.goto('/?view=year');
  await expect(page.getByRole('heading', { level: 1, name: /^Today/ })).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('open Trending from Home, search from it, and clearing the search comes back', async ({
  page,
}) => {
  await servedWithThePolicy(page);
  await page.goto('/');
  await refuseStatistics(page);
  await pickWithKeys(page, 'Track Echoes of Silence as…', 0);
  await page.getByRole('button', { name: 'See my Home' }).click();
  const field = page.getByRole('searchbox', { name: 'Search' });
  const today = page.getByRole('heading', { level: 1, name: /^Today/ });
  const trending = page.getByRole('heading', { level: 1, name: 'Trending this week' });
  await expect(today).toBeVisible();

  await field.fill('high tide');
  await expect(page.getByRole('heading', { level: 1, name: /^Results for/ })).toBeVisible();
  await field.fill('');
  await expect(today).toBeVisible();
  await expect(field).toBeFocused();

  await page.getByRole('link', { name: 'Trending', exact: true }).click();
  await expect(trending).toBeVisible();
  await field.fill('high tide');
  await expect(page.getByRole('heading', { level: 1, name: /^Results for/ })).toBeVisible();
  await field.fill('');
  await expect(trending).toBeVisible();

  await page.goto('/search?q=comet');
  await expect(page.getByRole('heading', { level: 1, name: /^Results for/ })).toBeVisible();
  await field.fill('');
  await expect(today).toBeVisible();
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('the Home link opens Home after a first title is added from its Trending', async ({
  page,
}) => {
  await page.goto('/');
  await refuseStatistics(page);
  await pickWithKeys(page, 'Track Echoes of Silence as…', 0);
  await expect(page.getByText('You’re tracking Echoes of Silence')).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Pages' })
    .getByRole('link', { name: 'Home', exact: true })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: /^Today/ })).toBeVisible();
});

test('the empty search field offers Trending, by pointer and by keyboard', async ({ page }) => {
  await page.goto('/library');
  await refuseStatistics(page);
  const field = page.getByRole('searchbox', { name: 'Search' });
  const offer = page.getByRole('link', { name: 'Trending this week' });
  const trending = page.getByRole('heading', { level: 1, name: 'Trending this week' });
  await expect(offer).toBeHidden();

  await field.click();
  await expect(offer).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(offer).toBeHidden();
  await expect(field).toBeFocused();

  await field.click();
  await offer.click();
  await expect(trending).toBeVisible();
  await expect(offer).toBeHidden();

  await page.goBack();
  await expect(page.getByRole('heading', { level: 1, name: 'Library' })).toBeVisible();
  await page.keyboard.press('/');
  await page.keyboard.press('ArrowDown');
  await expect(offer).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(trending).toBeVisible();

  await page.goBack();
  await field.fill('comet');
  await expect(offer).toBeHidden();
});
