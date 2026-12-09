// Times Media Search, Trending and Media details through the catalogue Edge Function and
// directly against TMDB, the way the web and the phone each ask. The fetch, the clock and
// the waiting come in as arguments, so Jest runs it on a fake network and the page in a
// browser.
import type { LatencyConfig, LatencyPlan } from './config';

export type Endpoint = 'search' | 'trending' | 'details';
/** Through the catalogue function, as the web asks, or straight to TMDB, as the phone does. */
export type Route = 'function' | 'tmdb';
export type Phase = 'cold' | 'warm';

/** One request's time, from sending it to having read its whole body, or why it failed. */
export interface Timing {
  endpoint: Endpoint;
  route: Route;
  phase: Phase;
  ms?: number;
  error?: string;
}

export interface MeasureDeps {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  /** Milliseconds, as `performance.now()`. */
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  onTiming?: (timing: Timing) => void;
}

const TMDB = 'https://api.themoviedb.org/3';
/** The phone reads TMDB in French; the function is asked for the same Language. */
const FUNCTION_LANGUAGE = 'fr';
const TMDB_LANGUAGE = 'fr-FR';

type Request = (endpoint: Endpoint, search: string) => Promise<void>;

function requests(config: LatencyConfig, plan: LatencyPlan, deps: MeasureDeps) {
  // `no-store`: Trending and details carry Cache-Control, and a browser cache hit isn't the
  // network.
  async function get(url: string, headers: Record<string, string>): Promise<string> {
    const res = await deps.fetch(url, { method: 'GET', headers, cache: 'no-store' });
    const body = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return body;
  }

  const { mediaType, tmdbId } = plan.details;

  const throughFunction: Request = async (endpoint, search) => {
    const base = `${config.supabaseUrl}/functions/v1/catalogue`;
    const path = {
      search: `search?language=${FUNCTION_LANGUAGE}&q=${encodeURIComponent(search)}`,
      trending: `trending?language=${FUNCTION_LANGUAGE}`,
      details: `media/${mediaType}/${tmdbId}?language=${FUNCTION_LANGUAGE}`,
    }[endpoint];
    await get(`${base}/${path}`, {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
    });
  };

  // What packages/client/src/catalogue/tmdb.ts asks for each screen.
  const tmdb = (path: string, params: Record<string, string> = {}) => {
    const url = new URL(`${TMDB}${path}`);
    url.searchParams.set('language', TMDB_LANGUAGE);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    return get(url.toString(), {
      Authorization: `Bearer ${config.tmdbToken}`,
      accept: 'application/json',
    });
  };

  const direct: Request = async (endpoint, search) => {
    if (endpoint === 'search') {
      await tmdb('/search/multi', { query: search, include_adult: 'false', page: '1' });
    } else if (endpoint === 'trending') {
      await tmdb('/trending/all/week');
    } else if (mediaType === 'movie') {
      await tmdb(`/movie/${tmdbId}`);
    } else {
      // A Series, then each of its Seasons side by side, Specials left out.
      const show = JSON.parse(await tmdb(`/tv/${tmdbId}`)) as {
        seasons?: { season_number: number }[];
      };
      const seasons = (show.seasons ?? []).filter((s) => s.season_number >= 1);
      await Promise.all(seasons.map((s) => tmdb(`/tv/${tmdbId}/season/${s.season_number}`)));
    }
  };

  return { function: throughFunction, tmdb: direct } satisfies Record<Route, Request>;
}

/**
 * Runs `plan`: first the cold starts, each a Search through both after `idleMs` with no
 * request, then the warm rounds, each Search (the round's query), Trending and details
 * through both, `gapMs` apart. Which Route goes first alternates by round. Every request
 * is timed on its own; a failed one is a failure, not a time.
 */
export async function measureLatency(
  config: LatencyConfig,
  plan: LatencyPlan,
  deps: MeasureDeps,
): Promise<Timing[]> {
  const send = requests(config, plan, deps);
  const timings: Timing[] = [];

  async function time(endpoint: Endpoint, route: Route, phase: Phase, search: string) {
    const start = deps.now();
    let timing: Timing;
    try {
      await send[route](endpoint, search);
      timing = { endpoint, route, phase, ms: deps.now() - start };
    } catch (e) {
      timing = { endpoint, route, phase, error: e instanceof Error ? e.message : String(e) };
    }
    timings.push(timing);
    deps.onTiming?.(timing);
  }

  const searchAt = (round: number) => plan.searches[round % plan.searches.length];

  for (let round = 0; round < plan.coldRounds; round++) {
    await deps.sleep(plan.idleMs);
    for (const route of ['function', 'tmdb'] as const) {
      await time('search', route, 'cold', searchAt(round));
    }
  }

  for (let round = 0; round < plan.warmRounds; round++) {
    for (const endpoint of ['search', 'trending', 'details'] as const) {
      const routes: Route[] = round % 2 === 0 ? ['function', 'tmdb'] : ['tmdb', 'function'];
      for (const route of routes) {
        await deps.sleep(plan.gapMs);
        await time(endpoint, route, 'warm', searchAt(round));
      }
    }
  }
  return timings;
}
