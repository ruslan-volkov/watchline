import type { Page } from '@playwright/test';

import type { SeededUser } from './seedUser';

type Credentials = Pick<SeededUser, 'email' | 'password'>;

export async function submitSignIn(page: Page, { email, password }: Credentials): Promise<void> {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function signInOnFirstVisit(page: Page, credentials: Credentials): Promise<void> {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Refuse', exact: true }).click();
  await submitSignIn(page, credentials);
}
