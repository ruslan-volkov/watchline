import type { Endpoint, Phase, Route, Timing } from './measure';

export const SEARCH_P95_BUDGET_MS = 400;

export interface Summary {
  endpoint: Endpoint;
  route: Route;
  phase: Phase;
  answered: number;
  failed: number;
  p50: number | null;
  p95: number | null;
}

const PHASES: Phase[] = ['warm', 'cold'];
const ENDPOINTS: Endpoint[] = ['search', 'trending', 'details'];
const ROUTES: Route[] = ['function', 'tmdb'];

function nearestRankPercentile(sorted: number[], p: number): number | null {
  if (sorted.length === 0) return null;
  return sorted[Math.ceil((p / 100) * sorted.length) - 1];
}

export function summarize(timings: Timing[]): Summary[] {
  const rows: Summary[] = [];
  for (const phase of PHASES) {
    for (const endpoint of ENDPOINTS) {
      for (const route of ROUTES) {
        const mine = timings.filter(
          (t) => t.phase === phase && t.endpoint === endpoint && t.route === route,
        );
        if (mine.length === 0) continue;
        const times = mine.flatMap((t) => (t.ms === undefined ? [] : [t.ms])).sort((a, b) => a - b);
        rows.push({
          endpoint,
          route,
          phase,
          answered: times.length,
          failed: mine.length - times.length,
          p50: nearestRankPercentile(times, 50),
          p95: nearestRankPercentile(times, 95),
        });
      }
    }
  }
  return rows;
}

export interface ReportContext {
  where: string;
  userAgent: string;
  at: string;
  idleMs: number;
}

const ENDPOINT_NAMES: Record<Endpoint, string> = {
  search: 'Media Search',
  trending: 'Trending',
  details: 'Media details',
};
const ROUTE_NAMES: Record<Route, string> = {
  function: 'Catalogue function',
  tmdb: 'TMDB directly',
};

const ms = (value: number | null) => (value === null ? '–' : String(Math.round(value)));

function verdict(rows: Summary[]): string {
  const search = rows.find(
    (r) => r.endpoint === 'search' && r.route === 'function' && r.phase === 'warm',
  );
  const budget = `the budget (p95 ≤ ${SEARCH_P95_BUDGET_MS} ms per Media Search keystroke, through the Catalogue function, cold starts apart)`;
  if (!search || search.p95 === null) {
    return `**Verdict:** no verdict against ${budget}: no Media Search through the function answered.`;
  }
  const within = search.p95 <= SEARCH_P95_BUDGET_MS;
  return `**Verdict:** ${within ? 'within' : 'over'} ${budget}: p95 ${ms(search.p95)} ms.`;
}

export function latencyReport(timings: Timing[], context: ReportContext): string {
  const rows = summarize(timings);
  const phaseName = (phase: Phase) =>
    phase === 'warm' ? 'warm' : `cold (after ${Math.round(context.idleMs / 1000)} s idle)`;
  return [
    `### Catalogue latency: ${context.where}`,
    '',
    `Measured ${context.at} in \`${context.userAgent}\`. Times in ms, from sending a request to reading its whole body.`,
    '',
    '| Request | Through | Phase | Answered | Failed | p50 | p95 |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map(
      (r) =>
        `| ${ENDPOINT_NAMES[r.endpoint]} | ${ROUTE_NAMES[r.route]} | ${phaseName(r.phase)} | ${r.answered} | ${r.failed} | ${ms(r.p50)} | ${ms(r.p95)} |`,
    ),
    '',
    verdict(rows),
    '',
  ].join('\n');
}
