import { expect, test } from '@playwright/test';

test('every icon the page names is an image, not the app’s page', async ({ page }) => {
  await page.goto('/sign-in');
  const addresses = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((links) => links.map((link) => (link as HTMLLinkElement).href));
  expect(addresses).toHaveLength(3);

  for (const address of addresses) {
    const answer = await page.request.get(address);
    expect(answer.ok(), address).toBe(true);
    expect(answer.headers()['content-type'], address).toMatch(/^image\//);
  }
});
