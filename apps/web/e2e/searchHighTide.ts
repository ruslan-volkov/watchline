import { expect, type Locator, type Page } from '@playwright/test';

export async function searchHighTide(page: Page): Promise<Locator> {
  await page.getByRole('searchbox', { name: 'Search' }).fill('high tide');
  await expect(page).toHaveURL(/\/search\?q=high/);
  return page.getByRole('link', { name: /High Tide/ });
}
