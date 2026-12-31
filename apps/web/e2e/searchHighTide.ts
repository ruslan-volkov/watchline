import { expect, type Locator, type Page } from '@playwright/test';

export const theShore = /^1\. The Shore/;
export const bilge = /^3\. Bilge/;
export const HIGH_TIDE_PAGE = /\/media\/tv\/200001$/;

async function highTideResult(page: Page): Promise<Locator> {
  await expect(page).toHaveURL(/\/search\?q=high/);
  return page.getByRole('link', { name: /High Tide/ });
}

export async function searchHighTide(page: Page): Promise<Locator> {
  await page.getByRole('searchbox', { name: 'Search' }).fill('high tide');
  return highTideResult(page);
}

export async function typeHighTide(page: Page): Promise<Locator> {
  await page.keyboard.press('/');
  await page.keyboard.type('high tide');
  return highTideResult(page);
}
