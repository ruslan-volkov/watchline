import { expect, test } from '@playwright/test';

import { seedUser } from './seedUser';
import { signInOnFirstVisit, submitSignIn } from './signIn';

test('a User deletes their account, after one failure, and cannot sign in again', async ({
  page,
}, testInfo) => {
  const user = await seedUser(`delete${testInfo.project.name}`);
  const menu = page.getByRole('button', { name: user.username });
  const deleteMyAccount = page.getByRole('button', { name: 'Delete my account' });
  const dialog = page.getByRole('dialog', { name: 'Delete your account?' });
  const confirm = dialog.getByRole('button', { name: 'Delete', exact: true });

  await signInOnFirstVisit(page, user);
  await menu.click();
  await deleteMyAccount.click();
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(deleteMyAccount).toBeFocused();

  const deletion = '**/functions/v1/delete-account';
  await page.route(deletion, (route) => route.fulfill({ status: 500, json: {} }));
  await deleteMyAccount.click();
  await confirm.click();
  await expect(dialog.getByRole('alert')).toContainText('Account not deleted');
  await expect(
    page.getByRole('button', { name: user.username, includeHidden: true }),
  ).toBeAttached();
  await page.unroute(deletion);

  await confirm.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
  await expect(menu).toBeHidden();
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).not.toContain(user.email);

  await page.getByRole('link', { name: 'Sign in' }).click();
  await submitSignIn(page, user);
  await expect(page.getByText('Wrong email or password.')).toBeVisible();
});
