import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const [beforeDir, afterDir, outDir] = process.argv.slice(2);
if (!beforeDir || !afterDir || !outDir) {
  throw new Error('Usage: tsx pair.ts <before dir> <after dir> <out dir>');
}

const pngs = (dir: string) => readdirSync(dir).filter((name) => name.endsWith('.png'));
const before = new Set(pngs(beforeDir));
const names = pngs(afterDir).filter((name) => before.has(name));
const dataUrl = (path: string) => `data:image/png;base64,${readFileSync(path).toString('base64')}`;

async function pair() {
  const browser = await chromium.launch({ channel: process.env.SCREENSHOT_BROWSER });
  const page = await browser.newPage();
  for (const name of names) {
    const width = name.startsWith('web-') ? 640 : 300;
    const figure = (label: string, dir: string) =>
      `<figure style="margin:0"><figcaption style="color:#fff;padding-bottom:6px">${label}</figcaption>` +
      `<img src="${dataUrl(join(dir, name))}" style="width:${width}px;display:block"></figure>`;
    await page.setContent(
      `<body style="margin:0;background:#888;font:600 16px system-ui">` +
        `<div id="pair" style="display:inline-flex;gap:12px;padding:12px">` +
        `${figure('Before', beforeDir)}${figure('After', afterDir)}</div></body>`,
    );
    await page.locator('#pair').screenshot({ path: join(outDir, name) });
  }
  await browser.close();
  console.log(`${names.length} pairs in ${outDir}`);
}

pair().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
