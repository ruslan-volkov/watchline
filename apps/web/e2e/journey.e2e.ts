import { expect, type Page, test } from '@playwright/test';

import { seedUser } from './seedUser';

/** No page of the slice scrolls sideways, at a desktop's width or a phone's. */
async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

/**
 * The critical web path: sign in, search, open a Series, Track it, Mark with a Cascade, Mark
 * a Special, reload, and the Marks and the Status are still there. The Series is « Marée
 * haute » of the Catalogue's fixtures (supabase/functions/sync-media/fixtures.ts), read in
 * English.
 */
test('sign in, search, Track a Series, Mark with a Cascade and a Special, then reload', async ({
  page,
  request,
}, testInfo) => {
  const user = await seedUser(request, `web${testInfo.project.name}`);

  await page.goto('/');
  await page.getByRole('link', { name: 'Sign in' }).click();
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();

  const search = page.getByRole('searchbox', { name: 'Search' });
  await search.fill('high tide');
  await expect(page).toHaveURL(/\/search\?q=high/);
  await expectNoSidewaysScroll(page);
  await page.getByRole('link', { name: /High Tide/ }).click();

  await expect(page).toHaveURL(/\/media\/tv\/200001$/);
  await expect(page.getByRole('heading', { name: 'High Tide', level: 1 })).toBeVisible();
  await expect(page.getByText('A coastal squad faces a string of disappearances.')).toBeVisible();

  await page.getByRole('button', { name: 'Watching' }).click();
  await expect(page.getByRole('button', { name: 'Watching' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  const third = page.getByRole('checkbox', { name: /^3\. Bilge/ });
  await third.click();
  const cascade = page.getByRole('dialog', { name: 'Earlier episodes not watched' });
  await expect(cascade).toContainText('2 episodes before S1E3 aren’t watched.');
  await cascade.getByRole('button', { name: 'This one + the earlier ones' }).click();
  await expect(page.getByRole('status').getByText('3 episodes marked watched')).toBeVisible();
  await expect(page.getByText('Next: S1E4')).toBeVisible();
  await expectNoSidewaysScroll(page);

  // The Specials come after the numbered Seasons, closed, and the Season count leaves them out.
  await expect(page.getByText(/2 seasons/)).toBeVisible();
  const specials = page.getByRole('button', { name: 'Specials', exact: true });
  await expect(specials).toHaveAttribute('aria-expanded', 'false');
  await specials.click();
  await page.getByRole('checkbox', { name: /^1\. Behind the Scenes/ }).click();
  await expect(page.getByRole('checkbox', { name: 'Unmark the specials' })).toBeChecked();
  await expect(cascade).toBeHidden();
  await expect(page.getByText('Next: S1E4')).toBeVisible();
  await expectNoSidewaysScroll(page);

  await page.reload();

  await expect(page.getByRole('heading', { name: 'High Tide', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Watching' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  for (const episode of [/^1\. The Shore/, /^2\. Undertow/, /^3\. Bilge/]) {
    await expect(page.getByRole('checkbox', { name: episode })).toBeChecked();
  }
  await expect(page.getByRole('checkbox', { name: /^4\. Slack Water/ })).not.toBeChecked();
  await expect(page.getByText('Next: S1E4')).toBeVisible();
  await page.getByRole('button', { name: 'Specials', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: /^1\. Behind the Scenes/ })).toBeChecked();
});

/**
 * A Guest (ADR 0007): someone with no session searches and opens a Media with no account
 * created; their first Track makes them a Guest and Tracks it; the invitation shows and the
 * trial survives a reload; clearing the browser's storage ends it.
 */
test('search with no session, Track as a Guest, then clear the storage', async ({ page }) => {
  const guests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/auth/v1/signup')) guests.push(request.url());
  });
  const banner = page.getByText('You’re trying Watchline as a Guest.');

  await page.goto('/');
  await page.getByRole('searchbox', { name: 'Search' }).fill('high tide');
  await expect(page).toHaveURL(/\/search\?q=high/);
  await page.getByRole('link', { name: /High Tide/ }).click();
  await expect(page.getByRole('heading', { name: 'High Tide', level: 1 })).toBeVisible();
  expect(guests).toEqual([]);
  await expect(banner).toBeHidden();

  const tracked = page.waitForResponse((response) => response.url().includes('/rpc/track_media'));
  await page.getByRole('button', { name: 'Watching' }).click();
  expect((await tracked).ok()).toBe(true);
  await expect(page.getByRole('button', { name: 'Watching' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(banner).toBeVisible();
  await expect(page).toHaveURL(/\/media\/tv\/200001$/);
  expect(guests).toHaveLength(1);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Watching' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByRole('checkbox', { name: /^1\. The Shore/ })).toBeVisible();
  await expect(banner).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guest' })).toBeVisible();

  // Signing in to an existing account drops the trial: the sign-in page says so first.
  await page.goto('/sign-in');
  await expect(page.getByText(/leaves your trial list behind/)).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'High Tide', level: 1 })).toBeVisible();

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'High Tide', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Watching' })).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(banner).toBeHidden();
  await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible();
});
