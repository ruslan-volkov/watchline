import { expect, type Page, test } from '@playwright/test';

import { ACCOUNT_SETUP_URL, refuseStatistics, sidewaysScroll } from './pageChecks';

const WIDTHS = [320, 390, 900, 1280];

async function openAccountSetup(page: Page, label: string) {
  await page.goto('/sign-up');
  await page.getByLabel('Email').fill(`${label}${Date.now() % 1_000_000}@test.local`);
  await page.getByLabel('Password').fill('test-password-123');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(ACCOUNT_SETUP_URL);
}

async function expectTheLook(page: Page, where: string) {
  const title = page.getByRole('heading', { level: 1 });
  await expect(title, where).toHaveCount(1);
  await expect(title, where).toHaveCSS('font-size', '26px');

  const yellowButtons = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('span'));
    probe.style.backgroundColor = 'var(--color-primary)';
    const yellow = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return [...document.querySelectorAll('button, a')].filter(
      (control) => getComputedStyle(control).backgroundColor === yellow,
    ).length;
  });
  expect(yellowButtons, where).toBeLessThanOrEqual(1);

  const unlabelled = await page.evaluate(() =>
    [...document.querySelectorAll('input')]
      .filter((field) => (field.labels?.length ?? 0) === 0)
      .map((field) => field.name),
  );
  expect(unlabelled, where).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`the pages outside the main layout keep one title and one yellow button: ${scheme}`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/sign-in');
    await refuseStatistics(page);

    for (const path of ['/sign-in', '/sign-up', '/privacy', '/confirm']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expectTheLook(page, path);
    }

    await openAccountSetup(page, `look${scheme}`);
    await expectTheLook(page, '/account-setup');
  });
}

test('a wrong password is announced as an alert next to labelled fields', async ({ page }) => {
  await page.goto('/sign-in');
  await refuseStatistics(page);
  await page.getByLabel('Email').fill('nobody@test.local');
  await page.getByLabel('Password').fill('wrong-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveValue('nobody@test.local');
});

test('account setup never scrolls sideways', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'phone', 'the desktop run tries every width');
  await page.goto('/sign-in');
  await refuseStatistics(page);
  await openAccountSetup(page, 'widths');

  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await sidewaysScroll(page), `/account-setup at ${width}px`).toBeLessThanOrEqual(0);
  }
});
