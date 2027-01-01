import { readFileSync } from 'node:fs';

import type { Page } from '@playwright/test';

import { localStack } from './localStack';

const builtPolicy = () => {
  const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  const policy: string = vercel.headers[0].headers.find(
    (header: { key: string }) => header.key === 'Content-Security-Policy',
  ).value;
  return policy
    .replace('; upgrade-insecure-requests', '')
    .replace('connect-src', `connect-src ${localStack().apiUrl}`);
};

export async function servedWithThePolicy(page: Page) {
  const policy = builtPolicy();
  await page.route(
    (url) => !url.pathname.includes('.'),
    async (route) => {
      try {
        const response = await route.fetch();
        await route.fulfill({
          response,
          headers: { ...response.headers(), 'content-security-policy': policy },
        });
      } catch (error) {
        if (!/Test ended|has been closed/.test(String(error))) throw error;
      }
    },
  );
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { cspViolations: seen });
    document.addEventListener('securitypolicyviolation', (event) => {
      seen.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
}

export const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);
