import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type BrowserContextOptions, chromium, expect, type Page } from '@playwright/test';

import { type SeededUser, seedUser } from '../../apps/web/e2e/seedUser';
import { submitSignIn } from '../../apps/web/e2e/signIn';

export { expect };

interface Drive {
  page: Page;
  user: SeededUser;
  signIn(): Promise<void>;
  step(name: string): Promise<void>;
  rows(name: string, sql: string): string;
}

const config = readFileSync(join(__dirname, '../../supabase/config.toml'), 'utf8');
const project = /^project_id = "(.+)"$/m.exec(config)?.[1];
if (!project) throw new Error('supabase/config.toml has no project_id');
const database = `supabase_db_${project}`;

export async function drive(
  feature: string,
  act: (drive: Drive) => Promise<void>,
  options: BrowserContextOptions = {},
): Promise<void> {
  const run = process.argv[2];
  if (!run) throw new Error('Usage: npx tsx <script> <run directory>');
  const app = JSON.parse(readFileSync(join(run, 'app.json'), 'utf8'));
  process.env.API_URL = app.apiUrl;
  process.env.ANON_KEY = app.anonKey;

  const evidence = join(run, 'evidence', feature);
  mkdirSync(evidence, { recursive: true });
  const consoleLog = join(evidence, 'console.txt');
  writeFileSync(consoleLog, '');
  let count = 0;
  const next = (name: string) => join(evidence, `${String(++count).padStart(2, '0')}-${name}`);

  const user = await seedUser('verify');
  const browser = await chromium.launch({ channel: process.env.SCREENSHOT_BROWSER });
  const context = await browser.newContext({
    baseURL: app.webUrl,
    locale: 'en-US',
    viewport: { width: 1280, height: 800 },
    ...options,
  });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (['error', 'warning'].includes(message.type()))
      appendFileSync(consoleLog, `${message.type()}: ${message.text()}\n`);
  });
  page.on('pageerror', (error) => appendFileSync(consoleLog, `uncaught: ${error.message}\n`));

  const step = async (name: string) => {
    const file = next(name);
    await page.screenshot({ path: `${file}.png` });
    writeFileSync(`${file}.aria.yaml`, `${await page.locator('body').ariaSnapshot()}\n`);
    console.log(`${file}.png`);
  };

  try {
    await act({
      page,
      user,
      signIn: async () => {
        await page.goto('/sign-in');
        await submitSignIn(page, user);
        await page.getByRole('searchbox', { name: 'Search' }).waitFor();
      },
      step,
      rows: (name, sql) => {
        const result = execFileSync(
          'docker',
          [
            'exec',
            '-e',
            'PGOPTIONS=-c default_transaction_read_only=on',
            database,
            ...['psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-c', sql],
          ],
          { encoding: 'utf8' },
        );
        writeFileSync(`${next(name)}.txt`, `${sql}\n\n${result}`);
        console.log(`${name}\n${result}`);
        return result;
      },
    });
    console.log(`PASSED ${feature}: ${evidence}`);
  } catch (error) {
    console.error(error);
    console.error(`FAILED ${feature}: ${evidence}`);
    process.exitCode = 1;
    await step('failed').catch(() => undefined);
  } finally {
    await browser.close();
  }
}
