import { expect, test } from '@playwright/test';

const languages = [
  { locale: 'en-US', createAccount: 'Create an account', signIn: 'Sign in', refuse: 'Refuse' },
  { locale: 'fr-FR', createAccount: 'Créer un compte', signIn: 'Se connecter', refuse: 'Refuser' },
];

for (const { locale, createAccount, signIn, refuse } of languages) {
  test.describe(`on a small phone in ${locale}`, () => {
    test.use({ locale, viewport: { width: 375, height: 667 } });

    test('the usage statistics question leaves every link within reach', async ({ page }) => {
      const answer = page.getByRole('button', { name: refuse, exact: true });
      const scrollable = () =>
        page.evaluate(
          () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
        );

      await page.goto('/sign-in');
      await expect(answer).toBeInViewport({ ratio: 1 });
      await page.getByRole('link', { name: createAccount }).click({ timeout: 5_000 });

      await expect(page).toHaveURL(/\/sign-up$/);
      await expect(answer).toBeInViewport({ ratio: 1 });
      await page.getByRole('link', { name: signIn }).click({ timeout: 5_000 });

      await expect(page).toHaveURL(/\/sign-in$/);
      await answer.click();
      await expect(answer).toBeHidden();
      expect(await scrollable()).toBe(0);
    });
  });
}
