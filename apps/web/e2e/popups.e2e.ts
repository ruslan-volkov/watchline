import { expect, type Locator, type Page, test } from '@playwright/test';

import { answerLater, lastWatchedQuestion, pickEntryAction, pickStatusOnMedia } from './mediaPage';
import { servedWithThePolicy, violations } from './policy';
import { bilge, searchHighTide, typeHighTide } from './searchHighTide';
import { seedUser } from './seedUser';
import { signInOnFirstVisit } from './signIn';

const TARGETS = 'button, [role="menuitem"], [role="option"]';
const smallestTarget = 40;

async function expectLargeEnoughTargets(popup: Locator) {
  await popup.evaluate((element) =>
    Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished)),
  );
  const sizes = await popup.locator(TARGETS).evaluateAll((targets) =>
    targets.map((target) => {
      const box = target.getBoundingClientRect();
      return Math.min(box.width, box.height);
    }),
  );
  expect(sizes.length).toBeGreaterThan(0);
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(smallestTarget);
}

async function expectConcentricCorners(panel: Locator, lines: Locator) {
  const panelInner = await panel.evaluate((element) => {
    const style = getComputedStyle(element);
    return (
      Number.parseFloat(style.borderTopLeftRadius) -
      Number.parseFloat(style.borderTopWidth) -
      Number.parseFloat(style.paddingLeft)
    );
  });
  const corners = await lines.evaluateAll((elements) =>
    elements.map((element) => Number.parseFloat(getComputedStyle(element).borderTopLeftRadius)),
  );
  expect(corners.length).toBeGreaterThan(0);
  expect(new Set(corners)).toEqual(new Set([panelInner]));
}

async function expectAPanel(panel: Locator, lines: Locator) {
  await expect(panel).toBeVisible();
  await expectLargeEnoughTargets(panel);
  await expectConcentricCorners(panel, lines);
}

async function expectADialog(page: Page, name: string) {
  const dialog = page.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  await expectLargeEnoughTargets(dialog);
  expect(await dialog.locator('[data-variant="default"]').count()).toBeLessThanOrEqual(1);
  return dialog;
}

test('opens each menu, dialog and list in the look, with no Content-Security-Policy violation', async ({
  page,
}, testInfo) => {
  const user = await seedUser(`popups${testInfo.project.name}`);
  await servedWithThePolicy(page);
  await signInOnFirstVisit(page, user);

  await page.getByRole('button', { name: user.username }).click();
  const account = page.getByRole('dialog', { name: user.username });
  await expectAPanel(account, account.getByRole('button'));
  await account.getByRole('button', { name: 'Delete my account' }).click();
  await expectADialog(page, 'Delete your account?');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(account).toBeHidden();

  await searchHighTide(page);
  await page.getByRole('combobox', { name: 'Track High Tide as…' }).click();
  const statuses = page.getByRole('listbox');
  await expectAPanel(statuses.locator('..'), statuses.getByRole('option'));
  await page.keyboard.press('Escape');
  await expect(statuses).toBeHidden();

  await page.goto('/media/movie/100005');
  await page.getByRole('combobox', { name: 'Track Magnetic North as…' }).click();
  await page.getByRole('option', { name: 'Completed', exact: true }).click();
  const rating = await expectADialog(page, 'Rate Magnetic North');
  const stars = rating.getByRole('slider', { name: 'Your rating' });
  await expect(stars).toBeFocused();
  const notes = await rating.getByRole('textbox').boundingBox();
  const star = await rating.locator('[data-value="3.5"]').boundingBox();
  expect(star?.y, 'the stars sit under the notes').toBeGreaterThan(notes?.y ?? Number.NaN);
  await rating.locator('[data-value="3.5"]').click();
  await expect(stars).toHaveAttribute('aria-valuetext', '3.5 out of 5');
  await page.keyboard.press('Escape');
  await expect(rating).toBeHidden();

  await page.goto('/media/tv/200001');
  await pickStatusOnMedia(page, 'High Tide', 'Watching');
  await answerLater(page);
  await page.getByRole('checkbox', { name: bilge }).click();
  const cascade = await expectADialog(page, 'Earlier episodes not watched');
  await cascade.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('checkbox', { name: bilge })).toBeFocused();

  await pickEntryAction(page, 'High Tide', 'Stop tracking');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(
    page.getByRole('region', { name: 'Notifications' }).getByText('Removed from your lists'),
  ).toBeVisible();

  expect(await violations(page)).toEqual([]);
});

test('uses the Status menu, Remove, Undo and the account menu with the keyboard only', async ({
  page,
}, testInfo) => {
  const user = await seedUser(`keys${testInfo.project.name}`);
  await signInOnFirstVisit(page, user);
  const accountButton = page.getByRole('button', { name: user.username });
  await expect(accountButton).toBeVisible();

  const result = await typeHighTide(page);
  await expect(result).toBeVisible();
  await page.keyboard.press('ArrowDown');
  await expect(result).toBeFocused();
  await page.keyboard.press('Tab');
  const add = page.getByRole('combobox', { name: 'Track High Tide as…' });
  await expect(add).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Plan to watch' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('option', { name: 'Watching' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('listbox')).toBeHidden();
  await expect(add).toBeFocused();

  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Plan to watch' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('option', { name: 'Watching' })).toBeFocused();
  await page.keyboard.press('Enter');
  const asked = lastWatchedQuestion(page);
  await expect(asked.getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(asked).toBeHidden();
  const status = page.getByRole('combobox', { name: 'Status of High Tide' });
  await expect(status).toBeFocused();
  await expect(status).toHaveText('Watching');
  await expect(page.getByRole('status')).toHaveText('Added as Watching');

  await page.keyboard.press('Enter');
  await expect(page.getByRole('option', { name: 'Watching' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await expect(page.getByRole('option', { name: 'Watching' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('option', { name: /^Completed/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert')).toContainText('completed');
  await expect(status).toHaveText('Watching');
  await expect(status).toBeFocused();

  await page.keyboard.press('Enter');
  const completed = page.getByRole('option', { name: /^Completed/ });
  await expect(completed).toHaveText('CompletedNot all out yet');
  await expect(completed).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByRole('option', { name: 'Watching' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('option', { name: 'Dropped' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(status).toHaveText('Dropped');
  await expect(status).toBeFocused();
  await expect(page.getByRole('status')).toHaveText('Moved to Dropped');

  await page.keyboard.press('Tab');
  await expect(
    page.getByRole('button', { name: 'Remove High Tide from your lists' }),
  ).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(add).toBeFocused();

  const undo = page.getByRole('region', { name: 'Notifications' }).getByRole('button', {
    name: 'Undo',
  });
  for (
    let tab = 0;
    tab < 40 && !(await undo.evaluate((b) => b === document.activeElement));
    tab++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(undo).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(status).toHaveText('Dropped');

  await page.keyboard.press('/');
  for (
    let tab = 0;
    tab < 6 && !(await accountButton.evaluate((button) => button === document.activeElement));
    tab++
  ) {
    await page.keyboard.press('Tab');
  }
  await expect(accountButton).toBeFocused();
  await page.keyboard.press('Enter');
  const account = page.getByRole('dialog', { name: user.username });
  const english = account.getByRole('radio', { name: 'English' });
  await expect(english).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(account.getByRole('radio', { name: 'Français' })).toBeChecked();
  await page.keyboard.press('ArrowUp');
  await expect(english).toBeChecked();
  await expect(english).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(account).toBeHidden();
  await expect(accountButton).toBeFocused();
});
