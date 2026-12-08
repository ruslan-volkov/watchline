// What a latency measurement reads: where staging is and the tokens, from the environment
// (vite.config.ts), and how much to measure, from the page's query string.

/** The staging Catalogue function and direct TMDB, for the measurement page only. */
export interface LatencyConfig {
  supabaseUrl: string;
  anonKey: string;
  tmdbToken: string;
}

export type MediaType = 'movie' | 'tv';

/** How much one run measures. */
export interface LatencyPlan {
  /** Rounds of Search, Trending and details, each through the function and directly. */
  warmRounds: number;
  /** Search requests sent after `idleMs` without any request, as a cold start. */
  coldRounds: number;
  idleMs: number;
  /** The pause before each warm request: the web's 250 ms Media Search debounce. */
  gapMs: number;
  /** What a person has typed when the debounce fires, one per round, in turn. */
  searches: string[];
  details: { mediaType: MediaType; tmdbId: number };
}

const VARIABLES = {
  supabaseUrl: 'LATENCY_SUPABASE_URL',
  anonKey: 'LATENCY_SUPABASE_ANON_KEY',
  tmdbToken: 'LATENCY_TMDB_ACCESS_TOKEN',
} as const;

/** The config from the environment; throws naming each variable that is missing or wrong. */
export function readLatencyConfig(env: Record<string, string | undefined>): LatencyConfig {
  const missing = Object.values(VARIABLES).filter((name) => !env[name]?.trim());
  if (missing.length > 0) throw new Error(`Set ${missing.join(', ')} to measure latency.`);
  const read = (name: string) => (env[name] as string).trim();

  const supabaseUrl = read(VARIABLES.supabaseUrl).replace(/\/+$/, '');
  if (!/^https?:\/\/[^/]+/.test(supabaseUrl)) {
    throw new Error(`${VARIABLES.supabaseUrl} is not an address: ${supabaseUrl}`);
  }
  return {
    supabaseUrl,
    anonKey: read(VARIABLES.anonKey),
    tmdbToken: read(VARIABLES.tmdbToken),
  };
}

/** What people type before the debounce fires: prefixes and whole titles, in turn. */
const SEARCHES = [
  'sev',
  'severance',
  'the b',
  'the bear',
  'dun',
  'dune',
  'bre',
  'breaking bad',
  'lup',
  'lupin',
  'arc',
  'arcane',
  'succ',
  'succession',
  'fall',
  'fallout',
  'shog',
  'shogun',
  'the la',
  'the last of us',
  'mer',
  'mercredi',
];

/** A whole number from the query string, its default when absent; throws when it doesn't parse. */
function count(params: URLSearchParams, name: string, fallback: number, min: number): number {
  const raw = params.get(name);
  if (raw === null) return fallback;
  if (!/^[0-9]+$/.test(raw) || Number(raw) < min) {
    throw new Error(`?${name}= takes a whole number from ${min}: ${raw}`);
  }
  return Number(raw);
}

function details(params: URLSearchParams): LatencyPlan['details'] {
  const raw = params.get('details');
  // Severance: a Series with several Seasons, so the direct read makes several requests.
  if (raw === null) return { mediaType: 'tv', tmdbId: 95396 };
  const match = /^(movie|tv)\/([1-9][0-9]*)$/.exec(raw);
  if (!match) throw new Error(`?details= takes movie/<tmdbId> or tv/<tmdbId>: ${raw}`);
  return { mediaType: match[1] as MediaType, tmdbId: Number(match[2]) };
}

/** The plan: `?rounds=` warm rounds, `?cold=` cold starts after `?idle=` seconds, `?details=`. */
export function readLatencyPlan(params: URLSearchParams): LatencyPlan {
  return {
    warmRounds: count(params, 'rounds', 20, 1),
    coldRounds: count(params, 'cold', 3, 0),
    idleMs: count(params, 'idle', 120, 0) * 1000,
    gapMs: 250,
    searches: SEARCHES,
    details: details(params),
  };
}
