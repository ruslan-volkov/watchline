import type { Page } from '@playwright/test';

export const ACCOUNT_SETUP_URL = /\/account-setup$/;

export async function refuseStatistics(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Refuse', exact: true }).click();
}

export async function sidewaysScroll(page: Page): Promise<number> {
  return page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
}
