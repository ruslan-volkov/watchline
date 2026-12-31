import { expect, type Locator, type Page } from '@playwright/test';

export async function pressRoundMark(page: Page, mark: Locator, toast: string) {
  await expect(mark).toBeVisible();
  const box = await mark.boundingBox();
  expect(box?.width).toBeGreaterThanOrEqual(40);
  expect(box?.height).toBeGreaterThanOrEqual(40);

  await mark.click();
  const toasts = page.getByRole('region', { name: 'Notifications' });
  await expect(toasts.getByText(toast)).toBeVisible();
  return toasts;
}
