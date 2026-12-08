// The measurement page: reads the plan, runs it in this browser and shows the report to
// post on #55. The logic is in measure.ts and report.ts.
import { type LatencyConfig, readLatencyPlan } from './config';
import { measureLatency } from './measure';
import { latencyReport } from './report';

declare const __LATENCY_CONFIG__: LatencyConfig;

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id);
  if (!found) throw new Error(`The page has no #${id}`);
  return found as T;
}

const where = element<HTMLInputElement>('where');
const start = element<HTMLButtonElement>('start');
const copy = element<HTMLButtonElement>('copy');
const status = element<HTMLParagraphElement>('status');
const report = element<HTMLTextAreaElement>('report');
const log = element<HTMLPreElement>('log');

const plan = readLatencyPlan(new URLSearchParams(window.location.search));
const total = plan.coldRounds * 2 + plan.warmRounds * 6;
element('plan').textContent =
  `Against ${__LATENCY_CONFIG__.supabaseUrl}: ${plan.coldRounds} cold starts after ` +
  `${plan.idleMs / 1000} s idle each, then ${plan.warmRounds} warm rounds, ` +
  `${plan.details.mediaType}/${plan.details.tmdbId} for details. Keep the screen on.`;

start.addEventListener('click', async () => {
  start.disabled = true;
  copy.disabled = true;
  report.value = '';
  log.textContent = '';
  const at = new Date().toISOString();
  let done = 0;
  try {
    const timings = await measureLatency(__LATENCY_CONFIG__, plan, {
      fetch: (url, init) => fetch(url, init),
      now: () => performance.now(),
      sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
      onTiming: (t) => {
        done += 1;
        status.textContent = `${done} of ${total} requests`;
        const outcome = t.ms === undefined ? `failed: ${t.error}` : `${Math.round(t.ms)} ms`;
        log.textContent = `${t.phase} ${t.endpoint} via ${t.route}: ${outcome}\n${log.textContent}`;
      },
    });
    report.value = latencyReport(timings, {
      where: where.value.trim() || 'unspecified',
      userAgent: navigator.userAgent,
      at,
      idleMs: plan.idleMs,
    });
    status.textContent = 'Done. Copy the report onto #55.';
    copy.disabled = false;
  } finally {
    start.disabled = false;
  }
});

// A phone opening the page at the laptop's address isn't a secure context, so it has no
// clipboard API: the report is selected for the person to copy instead.
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(report.value);
    status.textContent = 'Copied.';
  } catch {
    report.select();
    status.textContent = 'Selected: copy it with the browser.';
  }
});
