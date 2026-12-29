// PROTOTYPE, throwaway: screenshots of one direction, to look at your own work.
//   node src/visual-prototype/shoot.mjs D                      every page, light and dark, at 1280
//   node src/visual-prototype/shoot.mjs D --pages=home,media-series --themes=dark --widths=390,1280
//   node src/visual-prototype/shoot.mjs D --query="page=lists&list=all&as=posters" --full
// Needs the dev server (`npm run prototype:visual`, port 5203). PNGs land in test-results/visual-prototype/.
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';

const pages = {
  home: 'page=home',
  'home-month': 'page=home&view=month',
  'home-new': 'page=home&new=1',
  lists: 'page=lists',
  'lists-all': 'page=lists&list=all',
  'lists-posters': 'page=lists&list=plan&as=posters',
  'media-series': 'page=media&id=severance',
  'media-movie': 'page=media&id=past-lives',
  search: 'page=search&q=the',
  friends: 'page=friends',
};
const [variant = 'A', ...flags] = process.argv.slice(2);
const flag = (name) =>
  flags
    .find((f) => f.startsWith(`--${name}=`))
    ?.slice(name.length + 3)
    .replace(/^"|"$/g, '');
const query = flag('query');
const names = query ? ['custom'] : (flag('pages')?.split(',') ?? Object.keys(pages));
const themes = flag('themes')?.split(',') ?? ['light', 'dark'];
const widths = (flag('widths')?.split(',') ?? ['1280']).map(Number);
const full = flags.includes('--full');
const busy = flags.includes('--busy') ? '&busy=1' : '';
const out = `test-results/visual-prototype/${variant}`;
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
for (const width of widths) {
  const context = await browser.newContext({
    viewport: { width, height: width < 600 ? 844 : 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => console.error(`ERROR on the page: ${error.message}`));
  page.on('console', (m) => m.type() === 'error' && console.error(`console: ${m.text()}`));
  for (const name of names) {
    for (const theme of themes) {
      const address = `http://localhost:5203/visual-prototype.html?framed=1&variant=${variant}&${query ?? pages[name]}${theme === 'dark' ? '&dark=1' : ''}${busy}`;
      await page.goto(address, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      if (sideways > 0)
        console.error(`SIDEWAYS OVERFLOW of ${sideways}px: ${name} ${theme} ${width}`);
      const file = `${out}/${name}-${theme}-${width}${busy ? '-busy' : ''}${full ? '-full' : ''}.png`;
      await page.screenshot({ path: file, fullPage: full });
      console.log(file);
    }
  }
  await context.close();
}
await browser.close();
