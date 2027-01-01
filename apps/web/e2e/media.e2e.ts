import { expect, type Locator, type Page, test } from '@playwright/test';

import { answerLater, pickEntryAction, pickStatusOnMedia } from './mediaPage';
import { refuseStatistics, sidewaysScroll } from './pageChecks';
import { servedWithThePolicy, violations } from './policy';
import { theShore } from './searchHighTide';
import { seedUser } from './seedUser';
import { signInOnFirstVisit } from './signIn';

const WIDTHS = [320, 390, 900, 1280];

const yourEntry = (page: Page) => page.getByRole('complementary', { name: 'Your entry' });
const rating = (page: Page) => page.getByRole('slider', { name: 'Your rating' });

async function trackHighTide(page: Page, label: string) {
  const user = await seedUser(label);
  await servedWithThePolicy(page);
  await signInOnFirstVisit(page, user);
  await expect(page.getByRole('button', { name: user.username })).toBeVisible();
  await page.goto('/media/tv/200001');
  await pickStatusOnMedia(page, 'High Tide', 'Watching');
  await answerLater(page);
}

const earlierQuestion = (page: Page) =>
  page.getByRole('dialog', { name: 'Earlier episodes not watched' });

const entrySaved = (page: Page) =>
  page.waitForResponse((response) => response.url().includes('/rpc/update_entry'));

async function rateWithTheKeyboard(page: Page, steps: number) {
  const saved = entrySaved(page);
  await rating(page).focus();
  for (let step = 0; step < steps; step++) await page.keyboard.press('ArrowRight');
  await saved;
}

async function rateThreeAndAHalf(page: Page, onPhone: boolean) {
  if (!onPhone) return rateWithTheKeyboard(page, 7);
  const rate = yourEntry(page).getByRole('button', { name: 'Rate', exact: true });
  await rate.click();
  const dialog = page.getByRole('dialog', { name: 'Rate High Tide' });
  await dialog.locator('[data-value="3.5"]').click();
  const saved = entrySaved(page);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await saved;
  await expect(dialog).toBeHidden();
}

test('Remove from the Media page, Undo, and the Marks and Rating are still there', async ({
  page,
}, testInfo) => {
  const onPhone = testInfo.project.name === 'phone';
  const rated = onPhone
    ? page.getByRole('button', { name: 'Your rating: 3.5 out of 5' })
    : page.locator('input[type=range][aria-valuetext="3.5 out of 5"]');
  await trackHighTide(page, `media${testInfo.project.name}`);
  await page.getByRole('checkbox', { name: theShore }).click();
  await expect(page.getByRole('checkbox', { name: theShore })).toBeChecked();
  await rateThreeAndAHalf(page, onPhone);
  await expect(rated).toBeAttached();

  await pickEntryAction(page, 'High Tide', 'Stop tracking');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('combobox', { name: 'Track High Tide as…' })).toBeFocused();
  await expect(rated).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: theShore })).not.toBeChecked();

  await page
    .getByRole('region', { name: 'Notifications' })
    .getByRole('button', { name: 'Undo' })
    .click();
  const status = page.getByRole('combobox', { name: 'Status of High Tide' });
  await expect(status).toHaveText('Watching');
  await expect(status).toBeFocused();
  await expect(rated).toBeAttached();
  await expect(page.getByRole('checkbox', { name: theShore })).toBeChecked();

  await page.reload();
  await expect(status).toHaveText('Watching');
  await expect(rated).toBeAttached();
  await expect(page.getByRole('checkbox', { name: theShore })).toBeChecked();
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('a half Rating is cleared with the keyboard, and notes are saved in place', async ({
  page,
}, testInfo) => {
  await trackHighTide(page, `notes${testInfo.project.name}`);
  const onPhone = testInfo.project.name === 'phone';
  if (!onPhone) {
    await rateWithTheKeyboard(page, 1);
    await expect(rating(page)).toHaveAttribute('aria-valuetext', '0.5 out of 5');
    const cleared = entrySaved(page);
    await page.keyboard.press('Delete');
    await expect(rating(page)).toHaveAttribute('aria-valuetext', 'Not rated yet');
    await expect(rating(page)).toBeFocused();
    await cleared;
  }

  await pickEntryAction(page, 'High Tide', 'Notes');
  const notes = page.getByRole('textbox', { name: 'Notes on High Tide' });
  await expect(notes).toBeFocused();
  await notes.fill('The tide scenes are great');
  await page.getByRole('button', { name: 'Save notes' }).click();
  await expect(notes).toBeHidden();
  await expect(yourEntry(page).getByText('The tide scenes are great')).toBeVisible();
  await expect(page.getByRole('status')).toHaveText('Notes saved');

  await page.reload();
  await expect(yourEntry(page).getByText('The tide scenes are great')).toBeVisible();
  if (onPhone) await expect(page.getByRole('button', { name: 'Rate', exact: true })).toBeVisible();
  else await expect(rating(page)).toHaveAttribute('aria-valuetext', 'Not rated yet');
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('Seasons fold with the keyboard, open all, and a Mark keeps the one in use open', async ({
  page,
}, testInfo) => {
  await trackHighTide(page, `seasons${testInfo.project.name}`);
  const seasonOne = page.getByRole('button', { name: 'Season 1', exact: true });
  const seasonTwo = page.getByRole('button', { name: 'Season 2', exact: true });
  await expect(seasonOne).toHaveAttribute('aria-expanded', 'true');
  await expect(seasonTwo).toHaveAttribute('aria-expanded', 'false');

  await seasonTwo.focus();
  await page.keyboard.press('Enter');
  await expect(seasonTwo).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Space');
  await expect(seasonTwo).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Enter');

  const row = (episode: RegExp) =>
    page.locator('label').filter({ has: page.getByRole('checkbox', { name: episode }) });
  expect((await row(theShore).boundingBox())?.height).toBeGreaterThanOrEqual(40);

  await page.getByRole('checkbox', { name: 'Mark Season 2 watched' }).click();
  await earlierQuestion(page).getByRole('button', { name: 'Only this season' }).click();
  await expect(page.getByRole('checkbox', { name: 'Unmark Season 2' })).toBeChecked();
  await expect(
    page.getByRole('listitem').filter({ has: seasonTwo }).getByText('1/8', { exact: true }),
  ).toBeVisible();
  await expect(seasonOne).toHaveAttribute('aria-expanded', 'true');
  await expect(seasonTwo).toHaveAttribute('aria-expanded', 'true');

  await page.getByRole('button', { name: 'Open all' }).click();
  await expect(page.getByRole('button', { name: 'Specials', exact: true })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  await expect(page.getByRole('button', { name: 'Close all' })).toBeFocused();
  await expect(page.getByRole('status')).toHaveText('All seasons open');
  expect(await sidewaysScroll(page), 'every Season open').toBeLessThanOrEqual(0);
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('the sticky column taller than the window scrolls with the page to its end, and nothing scrolls sideways', async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'the desktop run resizes to every width');
  await trackHighTide(page, `sticky${testInfo.project.name}`);
  await yourEntry(page).getByRole('button', { name: 'Notes' }).click();
  await page.getByRole('button', { name: 'Open all' }).click();

  await page.setViewportSize({ width: 1280, height: 480 });
  const column = yourEntry(page);
  expect(await column.evaluate((aside) => getComputedStyle(aside).position)).toBe('sticky');
  const box = await column.boundingBox();
  expect(box?.height, 'the column is taller than the window').toBeGreaterThan(480);
  expect(
    await column.evaluate((aside) => aside.scrollHeight - aside.clientHeight),
    'the column has no scroll of its own',
  ).toBeLessThanOrEqual(0);
  const remove = column.getByRole('button', { name: 'Stop tracking' });
  await page.mouse.move(900, 300);
  await page.mouse.wheel(0, 600);
  await expect(remove).toBeInViewport({ ratio: 1 });

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    expect(await sidewaysScroll(page), `the Media page at ${width}px`).toBeLessThanOrEqual(0);
  }
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('the title comes first: beside the entry on a computer, just above it and the Seasons on a phone', async ({
  page,
}, testInfo) => {
  await trackHighTide(page, `order${testInfo.project.name}`);
  const title = page.getByRole('heading', { level: 1, name: 'High Tide' });
  const seasons = page.getByRole('heading', { name: 'Seasons', exact: true });
  const left = async (part: typeof title) => (await part.boundingBox())?.x ?? Number.NaN;
  await expect(seasons).toBeVisible();

  if (testInfo.project.name === 'desktop') {
    expect(await left(title)).toBeLessThan(await left(yourEntry(page)));
    expect(await left(seasons)).toBeLessThan(await left(yourEntry(page)));
    return;
  }
  await page.setViewportSize({ width: 390, height: 664 });
  await expect(seasons).toBeInViewport({ ratio: 1 });
  await expect(yourEntry(page).getByText('S1 E1 · The Shore')).toBeVisible();
  await yourEntry(page).getByRole('button', { name: 'Mark S1 E1' }).click();
  await expect(page.getByRole('checkbox', { name: theShore })).toBeChecked();
  await expect(yourEntry(page).getByText('S1 E2 · Undertow')).toBeVisible();

  await pickEntryAction(page, 'High Tide', 'Pause');
  await expect(yourEntry(page).getByText('Paused', { exact: true })).toBeVisible();
  await pickEntryAction(page, 'High Tide', 'Resume');
  await expect(yourEntry(page).getByText('Paused', { exact: true })).toBeHidden();
  await yourEntry(page).getByRole('button', { name: 'More for High Tide' }).click();
  await expect(page.getByRole('menuitem')).toHaveText(['Notes', 'Pause', 'Stop tracking']);
  expect(await violations(page)).toEqual([]);
});

test('Marking a Season asks about the earlier ones: Cancel, both, then Undo', async ({
  page,
}, testInfo) => {
  await trackHighTide(page, `whole${testInfo.project.name}`);
  const markSeasonTwo = page.getByRole('checkbox', { name: 'Mark Season 2 watched' });
  const seasonOneDone = page.getByRole('checkbox', { name: 'Unmark Season 1' });
  const seasonTwoDone = page.getByRole('checkbox', { name: 'Unmark Season 2' });

  await markSeasonTwo.click();
  const asked = earlierQuestion(page);
  await expect(asked).toContainText('8 episodes before Season 2 aren’t watched.');
  await asked.getByRole('button', { name: 'Cancel' }).click();
  await expect(asked).toBeHidden();
  await expect(markSeasonTwo).toBeFocused();
  await expect(markSeasonTwo).not.toBeChecked();

  await markSeasonTwo.click();
  await asked.getByRole('button', { name: 'This season + the earlier ones' }).click();
  await expect(seasonOneDone).toBeChecked();
  await expect(seasonTwoDone).toBeChecked();

  await page
    .getByRole('region', { name: 'Notifications' })
    .getByRole('button', { name: 'Undo' })
    .click();
  await expect(seasonOneDone).toHaveCount(0);
  await expect(seasonTwoDone).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('a coloured button darkens under the pointer, round or wide', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'a finger has no hover');
  await trackHighTide(page, `hover${testInfo.project.name}`);
  const undoable = page.getByRole('region', { name: 'Notifications' });
  const darkens = async (button: Locator) => {
    await button.hover();
    await expect(button).toHaveCSS('filter', 'brightness(0.95)');
  };

  await darkens(page.getByRole('combobox', { name: 'Status of High Tide' }));
  await darkens(yourEntry(page).getByRole('button', { name: 'Mark S1 E1' }));
  await pickEntryAction(page, 'High Tide', 'Stop tracking');
  await darkens(undoable.getByRole('button', { name: 'Undo' }));
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

const moreLikeThis = (page: Page) => page.getByRole('region', { name: 'More like this' });

test('More like this puts a tracked title last, opens the rest, and opens a title', async ({
  page,
}, testInfo) => {
  const user = await seedUser(`similar${testInfo.project.name}`);
  await servedWithThePolicy(page);
  await signInOnFirstVisit(page, user);
  await expect(page.getByRole('button', { name: user.username })).toBeVisible();
  await page.goto('/media/movie/100001');
  await pickStatusOnMedia(page, 'Echoes of Silence', 'Plan to watch');

  await page.goto('/media/movie/100002');
  const similar = moreLikeThis(page);
  await expect(similar.getByRole('link')).toHaveCount(5);
  await expect(similar.getByRole('link').first()).toHaveAccessibleName(/^The Last Line, Movie/);
  await expect(similar.getByRole('link', { name: /Echoes of Silence/ })).toHaveCount(0);

  await similar.getByRole('button', { name: 'Show more' }).click();
  const tracked = similar.getByRole('link', { name: 'Echoes of Silence, Plan to watch' });
  await expect(tracked).toBeFocused();
  await expect(similar.getByRole('link').last()).toHaveAccessibleName(
    'Echoes of Silence, Plan to watch',
  );
  await expect(similar.getByRole('button', { name: 'Show more' })).toHaveCount(0);

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    expect(await sidewaysScroll(page), `More like this at ${width}px`).toBeLessThanOrEqual(0);
  }
  expect(await violations(page)).toEqual([]);

  await similar.getByRole('link', { name: /^Magnetic North,/ }).click();
  await expect(page).toHaveURL(/\/media\/movie\/100005$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Magnetic North' })).toBeVisible();
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test('More like this, for a visitor with no session, opens a title without making a Guest', async ({
  page,
}) => {
  await servedWithThePolicy(page);
  const guests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/auth/v1/signup')) guests.push(request.url());
  });

  await page.goto('/media/tv/200001');
  await refuseStatistics(page);
  const similar = moreLikeThis(page);
  await expect(similar.getByRole('link')).toHaveCount(5);
  await expect(similar.getByRole('link', { name: /^High Tide,/ })).toHaveCount(0);
  await expect(similar.getByRole('button', { name: 'Show more' })).toHaveCount(0);
  expect(await sidewaysScroll(page)).toBeLessThanOrEqual(0);

  await similar.getByRole('link', { name: /^Office 14,/ }).click();
  await expect(page).toHaveURL(/\/media\/tv\/200002$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Office 14' })).toBeVisible();
  expect(guests).toEqual([]);
  expect(await violations(page)).toEqual([]);
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});
