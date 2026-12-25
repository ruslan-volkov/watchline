import type { MediaType } from '@watchline/domain';

export interface LatencyConfig {
  supabaseUrl: string;
  anonKey: string;
  tmdbToken: string;
}

export interface LatencyPlan {
  warmRounds: number;
  coldRounds: number;
  idleMs: number;
  gapMs: number;
  searches: string[];
  details: { mediaType: MediaType; tmdbId: number };
}

const VARIABLES = {
  supabaseUrl: 'LATENCY_SUPABASE_URL',
  anonKey: 'LATENCY_SUPABASE_ANON_KEY',
  tmdbToken: 'LATENCY_TMDB_ACCESS_TOKEN',
} as const;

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
  if (raw === null) return { mediaType: 'tv', tmdbId: 95396 };
  const match = /^(movie|tv)\/([1-9][0-9]*)$/.exec(raw);
  if (!match) throw new Error(`?details= takes movie/<tmdbId> or tv/<tmdbId>: ${raw}`);
  return { mediaType: match[1] as MediaType, tmdbId: Number(match[2]) };
}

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
