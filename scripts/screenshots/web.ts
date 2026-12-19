import { chromium, type Page } from '@playwright/test';

const [baseUrl, outDir] = process.argv.slice(2);
const apiUrl = process.env.API_URL;
const anonKey = process.env.ANON_KEY;
if (!baseUrl || !outDir || !apiUrl || !anonKey) {
  throw new Error('Usage: API_URL=… ANON_KEY=… tsx web.ts <base URL> <out dir>');
}

const tracked = [
  ['High Tide', 'Watching'],
  ['Office 14', 'Completed'],
  ['Comet', 'Plan to watch'],
] as const;

async function seedUser() {
  const username = `shots${Date.now() % 1_000_000}`;
  const user = { email: `${username}@test.local`, password: 'test-password-123' };
  const headers = {
    apikey: anonKey,
    Authorization: `Bearer ${anonKey}`,
    'Content-Type': 'application/json',
  };
  const signUp = await fetch(`${apiUrl}/auth/v1/signup`, {
    method: 'POST',
    headers,
    body: JSON.stringify(user),
  });
  if (!signUp.ok) throw new Error(`sign-up: ${signUp.status} ${await signUp.text()}`);
  const { access_token: token, user: created } = (await signUp.json()) as {
    access_token: string;
    user: { id: string };
  };
  const profile = await fetch(`${apiUrl}/rest/v1/profiles?id=eq.${created.id}`, {
    method: 'PATCH',
    headers: { ...headers, Authorization: `Bearer ${token}` },
    body: JSON.stringify({ username }),
  });
  if (!profile.ok) throw new Error(`username: ${profile.status} ${await profile.text()}`);
  return user;
}

async function track(page: Page) {
  for (const [title, status] of tracked) {
    await page.goto(`${baseUrl}/search?q=${encodeURIComponent(title)}`);
    await page.getByRole('button', { name: `Add ${title} as…` }).click();
    await page
      .getByRole('menuitem', { name: status })
      .or(page.getByRole('button', { name: status, exact: true }))
      .first()
      .click();
    await page.getByRole('button', { name: `Remove ${title} from your lists` }).waitFor();
  }
}

async function capture() {
  const user = await seedUser();
  const browser = await chromium.launch({ channel: process.env.SCREENSHOT_BROWSER });
  for (const scheme of ['light', 'dark'] as const) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
      colorScheme: scheme,
      locale: 'en-US',
    });
    const shot = async (name: string) => {
      await page.waitForLoadState('networkidle');
      await page.screenshot({ path: `${outDir}/web-${scheme}-${name}.png` });
    };

    await page.goto(`${baseUrl}/sign-in`);
    await page.getByLabel('Email').fill(user.email);
    await page.getByLabel('Password').fill('not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('alert').first().waitFor();
    await shot('01-sign-in-error');
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.getByRole('searchbox', { name: 'Search' }).waitFor();
    if (scheme === 'light') await track(page);

    await page.goto(`${baseUrl}/search?q=o`);
    await shot('02-search-with-statuses');
    await page
      .getByRole('button', { name: /^Add .* as…$/ })
      .first()
      .click();
    await shot('03-track-menu');
    await page.keyboard.press('Escape');
    await page.goto(`${baseUrl}/`);
    await shot('04-home');
    await page.goto(`${baseUrl}/media/tv/200001`);
    await shot('05-media');
    await page.close();
  }
  await browser.close();
}

capture().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
