import { expect, test } from '@playwright/test';

const languages = [
  {
    locale: 'en-US',
    title: 'About',
    link: 'The TMDB website',
    refuse: 'Refuse',
    notice:
      'This application uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.',
  },
  {
    locale: 'fr-FR',
    title: 'À propos',
    link: 'Le site de TMDB',
    refuse: 'Refuser',
    notice:
      'Cette application utilise TMDB et les API de TMDB, mais elle n’est ni soutenue, ni certifiée, ni approuvée de quelque manière que ce soit par TMDB.',
  },
];

for (const { locale, title, link, refuse, notice } of languages) {
  test.describe(`with no session, in ${locale}`, () => {
    test.use({ locale });

    test('the footer credits TMDB with its logo, clear of the statistics question', async ({
      page,
    }) => {
      await page.goto('/');
      await page.getByRole('button', { name: refuse, exact: true }).click();

      const footer = page.getByRole('contentinfo');
      await expect(footer.getByRole('heading', { name: title })).toBeVisible();
      const credit = footer.getByText(notice);
      await credit.scrollIntoViewIfNeeded();
      await expect(credit).toBeInViewport({ ratio: 1 });

      const tmdb = footer.getByRole('link', { name: link });
      await expect(tmdb).toHaveAttribute('href', 'https://www.themoviedb.org');
      await expect
        .poll(() =>
          tmdb.getByRole('img').evaluate((image) => (image as HTMLImageElement).naturalWidth),
        )
        .toBeGreaterThan(0);
    });
  });
}
