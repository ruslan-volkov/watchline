import { type Browser, chromium, type Page } from '@playwright/test';

import { seedUser } from '../../apps/web/e2e/seedUser';
import { submitSignIn } from '../../apps/web/e2e/signIn';

const [baseUrl, outDir] = process.argv.slice(2);
if (!baseUrl || !outDir) {
  throw new Error('Usage: API_URL=… ANON_KEY=… tsx web.ts <base URL> <out dir>');
}

const tracked = [
  ['High Tide', 'Watching'],
  ['Office 14', 'Completed'],
  ['Comet', 'Plan to watch'],
] as const;

async function track(page: Page, titles: readonly (readonly [string, string])[]) {
  for (const [title, status] of titles) {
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

async function refuseStatistics(page: Page) {
  const refuse = page.getByRole('button', { name: 'Refuse', exact: true });
  if (await refuse.isVisible()) await refuse.click();
}

const menuButton = 'header button[aria-expanded]';
const menuPanel = `${menuButton} + div`;

async function openMenu(page: Page) {
  await page.locator(menuButton).click();
  await page.locator(menuPanel).waitFor();
}

async function openAbout(page: Page) {
  const about = page.locator(menuPanel).getByRole('button', { name: 'About' });
  if (await about.isVisible()) await about.click();
  await page.waitForFunction('[...document.images].every((image) => image.complete)');
}

async function openFeedback(page: Page) {
  const button = page.getByRole('button', { name: 'Send feedback' });
  if (await button.isVisible()) await button.click();
}

async function removeComet(page: Page) {
  await page.goto(`${baseUrl}/search?q=comet`);
  await page.getByRole('button', { name: 'Remove Comet from your lists' }).click();
  await page.getByRole('button', { name: 'Undo' }).waitFor();
}

async function askToDeleteAccount(page: Page) {
  const ask = page.locator(menuPanel).getByRole('button', { name: 'Delete my account' });
  if (await ask.isVisible()) await ask.click();
}

const breakMediaFactsLine = `{
  const join = Array.prototype.join;
  Array.prototype.join = function (separator) {
    if (separator === ' · ') throw new Error('Crash for a screenshot');
    return join.call(this, separator);
  };
}`;

async function crashMedia(page: Page) {
  await page.addInitScript(breakMediaFactsLine);
  await page.goto(`${baseUrl}/media/tv/200001`);
  await page.getByText('Something went wrong').waitFor({ timeout: 10_000 });
}

async function tellWhatHappened(page: Page) {
  const button = page.getByRole('button', { name: 'Tell us what happened' });
  if (await button.isVisible()) await button.click();
}

async function capturePhone(browser: Browser, scheme: 'light' | 'dark') {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: scheme,
    locale: 'en-US',
  });
  const shot = (name: string) =>
    page.screenshot({ path: `${outDir}/web-${scheme}-phone-${name}.png` });

  for (const [number, path] of ['sign-in', 'sign-up'].entries()) {
    await page.goto(`${baseUrl}/${path}`);
    await page.getByLabel('Email').waitFor();
    await page.waitForLoadState('networkidle');
    await shot(`0${number + 1}-${path}-first-visit`);
    await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
    await shot(`0${number + 1}-${path}-first-visit-scrolled`);
  }
  await refuseStatistics(page);
  await page.goto(`${baseUrl}/search?q=comet`);
  await page.waitForLoadState('networkidle');
  await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
  await shot('03-search-end');
  await openMenu(page);
  await shot('04-menu');
  await openAbout(page);
  await shot('05-menu-about-open');
  await page.goto(`${baseUrl}/privacy`);
  await page.waitForLoadState('networkidle');
  await shot('06-privacy');
  await page.goto(`${baseUrl}/`);
  await page.waitForLoadState('networkidle');
  await shot('07-home');
  await openFeedback(page);
  await shot('08-feedback-open');
  await track(page, [['Comet', 'Plan to watch']]);
  await removeComet(page);
  await shot('09-toast');
  await crashMedia(page);
  await shot('10-crash');
  await tellWhatHappened(page);
  await shot('11-crash-feedback-open');
  await page.close();
}

async function capture() {
  const user = await seedUser('shots');
  const browser = await chromium.launch({ channel: process.env.SCREENSHOT_BROWSER });
  for (const scheme of ['light', 'dark'] as const) {
    await capturePhone(browser, scheme);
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
    await page.getByLabel('Email').waitFor();
    await shot('00-sign-in-first-visit');
    await refuseStatistics(page);
    await submitSignIn(page, { email: user.email, password: 'not-the-password' });
    await page.getByRole('alert').first().waitFor();
    await shot('01-sign-in-error');
    await submitSignIn(page, user);
    await page.getByRole('searchbox', { name: 'Search' }).waitFor();
    if (scheme === 'light') await track(page, tracked);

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
    await page.goto(`${baseUrl}/search?q=o`);
    await page.waitForLoadState('networkidle');
    await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
    await shot('06-search-end');
    await openMenu(page);
    await shot('07-menu');
    await openAbout(page);
    await shot('08-menu-about-open');
    await page.goto(`${baseUrl}/privacy`);
    await shot('09-privacy');
    await page.goto(`${baseUrl}/privacy?lang=fr`);
    await shot('10-privacy-french');
    for (const lang of ['en', 'fr']) {
      await page.goto(`${baseUrl}/privacy?lang=${lang}#delete-account`);
      await shot(`11-privacy-delete-account-${lang}`);
    }
    await page.goto(`${baseUrl}/`);
    await openMenu(page);
    await askToDeleteAccount(page);
    await shot('12-delete-account');
    await page.goto(`${baseUrl}/`);
    await page.waitForLoadState('networkidle');
    await openFeedback(page);
    await shot('13-feedback-open');
    await removeComet(page);
    await shot('14-toast');
    await openFeedback(page);
    await shot('15-toast-feedback-open');
    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByRole('button', { name: 'Remove Comet from your lists' }).waitFor();
    await crashMedia(page);
    await shot('16-crash');
    await tellWhatHappened(page);
    await shot('17-crash-feedback-open');
    await page.close();
  }
  await browser.close();
}

capture().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
