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

const addTo = (page: Page, name: string | RegExp) =>
  page.getByRole('combobox', { name }).or(page.getByRole('button', { name })).first();

async function track(
  page: Page,
  titles: readonly (readonly [string, string])[],
  shotOnceTracked?: () => Promise<unknown>,
) {
  const asked = page.getByRole('dialog', { name: 'Last episode watched?' });
  for (const [title, status] of titles) {
    await page.goto(`${baseUrl}/search?q=${encodeURIComponent(title)}`);
    await addTo(page, new RegExp(`^(Add|Track) ${title} as…$`)).click();
    await page
      .getByRole('option', { name: status, exact: true })
      .or(page.getByRole('button', { name: status, exact: true }))
      .first()
      .click();
    const tracked = page.getByRole('button', { name: `Remove ${title} from your lists` });
    await asked.or(tracked).first().waitFor();
    if (status === 'Watching') {
      await page.waitForLoadState('networkidle');
      await shotOnceTracked?.();
    }
    if (await asked.isVisible()) await asked.getByRole('button', { name: 'Later' }).click();
    await tracked.waitFor();
  }
}

async function refuseStatistics(page: Page) {
  const refuse = page.getByRole('button', { name: 'Refuse', exact: true });
  if (await refuse.isVisible()) await refuse.click();
}

const panelIsAPopover = (page: Page) =>
  page.locator('header [data-slot="popover-trigger"]').isVisible();

async function menuPanel(page: Page) {
  return (await panelIsAPopover(page))
    ? page.locator('[data-slot="popover-content"]')
    : page.locator('header button[aria-expanded] + div');
}

async function openMenu(page: Page) {
  await page.waitForLoadState('networkidle');
  const button = (await panelIsAPopover(page))
    ? page.locator('header [data-slot="popover-trigger"]')
    : page.locator('header button[aria-expanded]');
  await button.click();
  await (await menuPanel(page)).waitFor();
}

async function openAbout(page: Page) {
  const about = (await menuPanel(page)).getByRole('button', { name: 'About' });
  if (await about.isVisible()) await about.click();
  await page.waitForFunction('[...document.images].every((image) => image.complete)');
}

async function openFeedback(page: Page) {
  const button = page.getByRole('button', { name: 'Send feedback' });
  if (await button.isVisible()) await button.click();
}

async function shootLongOverview(page: Page, shot: () => Promise<unknown>) {
  const sentence = 'A coastal squad faces a string of disappearances.';
  const served = '**/functions/v1/**';
  await page.route(served, async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll(sentence, Array(8).fill(sentence).join(' '));
    await route.fulfill({ response, body });
  });
  await page.goto(`${baseUrl}/media/tv/200001`);
  await page.waitForLoadState('networkidle');
  await shot();
  await page.unroute(served);
}

async function rateHalfway(page: Page) {
  const half = page.locator('[data-value="3.5"]');
  if (!(await half.isVisible())) return;
  await half.click();
  await page.mouse.move(0, 0);
  await page.evaluate('window.scrollTo(0, 0)');
}

async function removeComet(page: Page) {
  await page.goto(`${baseUrl}/search?q=comet`);
  await page.getByRole('button', { name: 'Remove Comet from your lists' }).click();
  await page.getByRole('button', { name: 'Undo' }).waitFor();
}

async function askToDeleteAccount(page: Page) {
  const ask = (await menuPanel(page)).getByRole('button', { name: 'Delete my account' });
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
    reducedMotion: 'reduce',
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
  await shootLongOverview(page, () => shot('08-media-not-tracked'));
  await track(
    page,
    [
      ['High Tide', 'Watching'],
      ['Comet', 'Plan to watch'],
    ],
    () => shot('08-tracked-as-watching'),
  );
  for (const [name, path] of [
    ['home-tracked', ''],
    ['library', 'library'],
    ['media', 'media/tv/200001'],
  ] as const) {
    await page.goto(`${baseUrl}/${path}`);
    await page.waitForLoadState('networkidle');
    await shot(`08-${name}`);
  }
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
      reducedMotion: 'reduce',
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
    if (scheme === 'light') await track(page, tracked, () => shot('02-tracked-as-watching'));

    await page.goto(`${baseUrl}/search?q=o`);
    await shot('02-search-with-statuses');
    await addTo(page, /^(Add|Track) .* as…$/).click();
    await shot('03-track-menu');
    await page.keyboard.press('Escape');
    await page.goto(`${baseUrl}/`);
    await shot('04-home');
    await page.goto(`${baseUrl}/?view=month`);
    await shot('04-home-by-month');
    await page.setViewportSize({ width: 900, height: 800 });
    await shot('04-home-by-month-900');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${baseUrl}/library?view=everything`);
    await shot('04-library-posters');
    await page.goto(`${baseUrl}/library?view=everything&as=rows`);
    await shot('04-library-rows');
    const more = page.getByRole('button', { name: /^More for / }).first();
    if (await more.isVisible()) await more.click();
    await shot('04-library-more');
    await page.keyboard.press('Escape');
    await page.goto(`${baseUrl}/media/tv/200001`);
    await shot('05-media');
    await page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)');
    await shot('05-media-end');
    await rateHalfway(page);
    await shot('05-media-rated');
    await page.goto(`${baseUrl}/library?view=watching`);
    await shot('05-library-watching');
    await page.goto(`${baseUrl}/friends`);
    await shot('05-friends');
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
