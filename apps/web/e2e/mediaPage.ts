import { expect, type Page } from '@playwright/test';

export async function pickStatusOnMedia(page: Page, title: string, status: string) {
  const menu = page.getByRole('combobox', {
    name: new RegExp(`^(Track ${title} as…|Status of ${title})$`),
  });
  await menu.click();
  await page.getByRole('option', { name: status, exact: true }).click();
  await expect(page.getByRole('combobox', { name: `Status of ${title}` })).toHaveText(status);
}

export const lastWatchedQuestion = (page: Page) =>
  page.getByRole('dialog', { name: 'Last episode watched?' });

export async function answerLater(page: Page) {
  const asked = lastWatchedQuestion(page);
  await asked.getByRole('button', { name: 'Later' }).click();
  await expect(asked).toBeHidden();
}

export async function pickEntryAction(page: Page, title: string, action: string) {
  const entry = page.getByRole('complementary', { name: 'Your entry' });
  const inPanel = entry.getByRole('button', { name: action });
  const more = entry.getByRole('button', { name: `More for ${title}` });
  await expect(inPanel.or(more)).toBeVisible();
  if (await inPanel.isVisible()) return inPanel.click();
  await more.click();
  await page.getByRole('menuitem', { name: action }).click();
}
