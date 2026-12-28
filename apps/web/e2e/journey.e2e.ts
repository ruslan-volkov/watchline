import { expect, type Page, test } from '@playwright/test';

import { seedUser } from './seedUser';
import { submitSignIn } from './signIn';

type Box = { x: number; y: number; width: number; height: number };

async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

function overlaps(a: Box, b: Box): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

test('sign in, search, Track a Series, Mark with a Cascade and a Special, then reload', async ({
  page,
}, testInfo) => {
  const user = await seedUser(`web${testInfo.project.name}`);

  await page.goto('/');
  await page.getByRole('button', { name: 'Refuse' }).click();
  await page.getByRole('link', { name: 'Sign in' }).click();
  await submitSignIn(page, user);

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

test('search with no session, Track as a Guest, then clear the storage', async ({ page }) => {
  const guests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/auth/v1/signup')) guests.push(request.url());
  });
  const banner = page.getByText('You’re trying Ostensibly as a guest.');

  await page.goto('/');
  const accept = page.getByRole('button', { name: 'Accept' });
  await accept.click();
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
  await expect(accept).toBeHidden();
  await expect(banner).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guest' })).toBeVisible();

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

test('send Feedback with no session, and become a Guest by sending it', async ({ page }) => {
  const guests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/auth/v1/signup')) guests.push(request.url());
  });
  const banner = page.getByText('You’re trying Ostensibly as a guest.');

  await page.goto('/');
  await page.getByRole('button', { name: 'Refuse' }).click();
  const corner = page.getByRole('button', { name: 'Send feedback' });
  await corner.click();
  const panel = page.getByRole('dialog', { name: 'Send feedback' });
  await expect(panel.getByText('Your feedback will be sent as a guest.')).toBeVisible();
  await panel.getByRole('textbox', { name: 'Your message' }).fill('The Home row is empty');
  await panel.getByRole('radio', { name: 'A problem' }).check();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(corner).toBeFocused();
  expect(guests).toEqual([]);
  await expect(banner).toBeHidden();

  await corner.click();
  await expect(panel.getByRole('textbox', { name: 'Your message' })).toHaveValue(
    'The Home row is empty',
  );
  const sent = page.waitForResponse((response) => response.url().includes('/rpc/send_feedback'));
  await panel.getByRole('button', { name: 'Send' }).click();
  expect((await sent).ok()).toBe(true);

  const thanks = page.getByRole('status').getByText("Thanks, it's sent. Every message gets read.");
  await expect(thanks).toBeVisible();
  await expect(panel).toBeHidden();
  const [toast, button] = [await thanks.boundingBox(), await corner.boundingBox()];
  expect(toast && button && overlaps(toast, button)).toBe(false);
  await expect(banner).toBeVisible();
  expect(guests).toHaveLength(1);
});
