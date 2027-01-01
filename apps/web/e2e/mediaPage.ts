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
