import { expect, type Page, test } from '@playwright/test';

import { seedUser } from './seedUser';

const english = {
  title: 'About',
  link: 'The TMDB website',
  notice:
    'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
};
const french = {
  title: 'À propos',
  link: 'Le site de TMDB',
  notice:
    'Cette application utilise TMDB et les API de TMDB, mais elle n’est ni soutenue, ni certifiée, ni approuvée de quelque manière que ce soit par TMDB.',
};

async function expectCreditInMenu(page: Page, menu: string, credit: typeof english) {
  await page.getByRole('banner').getByRole('button', { name: menu, exact: true }).click();
  const panel = page.getByRole('banner');
  await expect(panel.getByText(credit.notice)).toHaveCount(0);
  const about = panel.getByRole('button', { name: credit.title, exact: true, expanded: false });
  await about.focus();
  await page.keyboard.press('Enter');

  const tmdb = panel.getByRole('link', { name: credit.link });
  await expect(tmdb).toHaveAttribute('href', 'https://www.themoviedb.org');
  await expect
    .poll(() => tmdb.getByRole('img').evaluate((image) => (image as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);

  const notice = panel.getByText(credit.notice);
  await expect(notice).toBeInViewport({ ratio: 0.99 });
}

test.describe('on a small phone, the header’s menu credits TMDB', () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('with no session', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Refuse', exact: true }).click();
    await expectCreditInMenu(page, 'Settings', english);
  });

  test('to a Guest', async ({ page }) => {
    await page.goto('/media/tv/200001');
    await page.getByRole('button', { name: 'Refuse', exact: true }).click();
    await page.getByRole('button', { name: 'Watching' }).click();
    await expect(page.getByText('You’re trying Ostensibly as a guest.')).toBeVisible();
    await expectCreditInMenu(page, 'Guest', english);
  });

  test('to a User', async ({ page }) => {
    const user = await seedUser('about');
    await page.goto('/sign-in');
    await page.getByRole('button', { name: 'Refuse', exact: true }).click();
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('button', { name: user.username }).click();
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Escape');
    await expectCreditInMenu(page, user.username, english);
  });

  test.describe('in French', () => {
    test.use({ locale: 'fr-FR' });

    test('with no session', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Refuser', exact: true }).click();
      await expectCreditInMenu(page, 'Réglages', french);
    });
  });
});
