// What the catalogue Edge Function answers, as a function of the request: Media Search,
// Trending and Media details in the Language the caller asks for. Kept free of Deno APIs
// so Jest can test it; index.ts only picks the Catalogue adapter and serves it.
import {
  type CatalogueDetails,
  CatalogueError,
  type CatalogueSearch,
  type EpisodeRefSnapshot,
  inLanguage,
  type Language,
  type MediaDetailsSnapshot,
  type MediaSummarySnapshot,
  type MediaType,
  type Run,
} from '../sync-media/catalogue.ts';

/** Where the function reads the Catalogue: TMDB, or the fixtures without a token. */
export type CatalogueSource = CatalogueSearch & CatalogueDetails;

// The answers below are the app's MediaSummary and MediaDetails (packages/domain
// media/types.ts), copied here as docs/adr/0009 asks. The app's adapter parses them.

/** One Media in a list of results. */
export interface MediaResult {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  overview?: string;
}

export interface EpisodeResult {
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  airDate: string | null;
}

/**
 * One Media's details. A Series also has its Seasons, Specials left out, as the app shows,
 * each with no Episodes: the web reads them from the copy.
 */
export interface MediaDetailsResult extends MediaResult {
  /** TMDB's own status word, which the app's release line reads. */
  status: string | null;
  seasons?: { seasonNumber: number; name: string; episodes: EpisodeResult[] }[];
  seasonCount?: number;
  lastAirDate?: string | null;
  lastEpisodeToAir?: EpisodeResult | null;
  nextEpisodeToAir?: EpisodeResult | null;
}

/** How long a browser may keep each answer. Search changes as people type: not cached. */
const TRENDING_CACHE = 'public, max-age=3600';
const DETAILS_CACHE = 'public, max-age=86400';

/** The web calls from its own origin; nothing here depends on who calls. */
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
};

function json(body: unknown, status = 200, cacheControl?: string): Response {
  const headers: Record<string, string> = { ...CORS, 'Content-Type': 'application/json' };
  if (cacheControl) headers['Cache-Control'] = cacheControl;
  return new Response(JSON.stringify(body), { status, headers });
}

/** A Series' Run as TMDB's status word. */
const STATUS_OF_RUN: Record<Run, string> = {
  running: 'Returning Series',
  ended: 'Ended',
  canceled: 'Canceled',
  unreleased: 'Planned',
};

/** The generic names TMDB gives an untitled Season or Episode. */
const GENERIC = {
  season: { fr: (n: number) => `Saison ${n}`, en: (n: number) => `Season ${n}` },
  episode: { fr: (n: number) => `Épisode ${n}`, en: (n: number) => `Episode ${n}` },
};

function result(media: MediaSummarySnapshot, language: Language): MediaResult {
  const overview = inLanguage(language, media.overview, null);
  return {
    tmdbId: media.ref.tmdbId,
    mediaType: media.ref.mediaType,
    title: inLanguage(language, media.title, media.originalTitle),
    posterPath: media.posterPath,
    backdropPath: media.backdropPath,
    releaseDate: media.releaseDate,
    ...(overview === null ? {} : { overview }),
  };
}

/**
 * A Movie's status, which the snapshot doesn't keep: Released once its Release Date has
 * passed, otherwise still to come.
 */
function movieStatus(releaseDate: string | null, today: string): string {
  return releaseDate !== null && releaseDate <= today ? 'Released' : 'Planned';
}

function episode(e: EpisodeRefSnapshot | null, language: Language): EpisodeResult | null {
  if (e === null) return null;
  return {
    seasonNumber: e.seasonNumber,
    episodeNumber: e.episodeNumber,
    title: inLanguage(language, e.title, GENERIC.episode[language](e.episodeNumber)),
    airDate: e.airDate,
  };
}

function details(
  media: MediaDetailsSnapshot,
  language: Language,
  today: string,
): MediaDetailsResult {
  const base = result(media, language);
  if (media.ref.mediaType === 'movie') {
    return { ...base, status: movieStatus(media.releaseDate, today) };
  }
  const seasons = media.seasons
    .filter((s) => !s.isSpecial && s.episodeCount > 0)
    .map((s) => ({
      seasonNumber: s.seasonNumber,
      name: inLanguage(language, s.name, GENERIC.season[language](s.seasonNumber)),
      // Sent empty so a web built before Seasons lost their Episodes still reads the answer.
      episodes: [],
    }));
  const last = episode(media.lastEpisode, language);
  return {
    ...base,
    status: media.run === null ? null : STATUS_OF_RUN[media.run],
    seasons,
    seasonCount: seasons.length,
    lastAirDate: last?.airDate ?? null,
    lastEpisodeToAir: last,
    nextEpisodeToAir: episode(media.nextEpisode, language),
  };
}

type Route =
  | { endpoint: 'search'; language: Language; query: string }
  | { endpoint: 'trending'; language: Language }
  | { endpoint: 'details'; language: Language; mediaType: MediaType; tmdbId: number };

/** The request as a Route; 'bad_request' when it names an endpoint wrongly, null when none. */
function readRoute(url: URL): Route | 'bad_request' | null {
  const segments = url.pathname.split('/');
  const path = segments.slice(segments.indexOf('catalogue') + 1);
  const endpoint = path[0];
  if (!['search', 'trending', 'media'].includes(endpoint)) return null;

  const language = url.searchParams.get('language');
  if (language !== 'fr' && language !== 'en') return 'bad_request';

  if (endpoint === 'search' && path.length === 1) {
    const query = url.searchParams.get('q');
    return query === null ? 'bad_request' : { endpoint: 'search', language, query };
  }
  if (endpoint === 'trending' && path.length === 1) return { endpoint: 'trending', language };
  if (endpoint === 'media' && path.length === 3) {
    const [, mediaType, id] = path;
    if (mediaType !== 'movie' && mediaType !== 'tv') return 'bad_request';
    if (!/^[1-9][0-9]*$/.test(id)) return 'bad_request';
    return { endpoint: 'details', language, mediaType, tmdbId: Number(id) };
  }
  return null;
}

async function answer(route: Route, catalogue: CatalogueSource, today: string) {
  const { language } = route;
  switch (route.endpoint) {
    case 'search': {
      const found = await catalogue.search(route.query);
      return json(found.map((m) => result(m, language)));
    }
    case 'trending': {
      const found = await catalogue.trending();
      return json(
        found.map((m) => result(m, language)),
        200,
        TRENDING_CACHE,
      );
    }
    case 'details': {
      const { mediaType, tmdbId } = route;
      const media = await catalogue.details({ mediaType, tmdbId }, language);
      return json(details(media, language, today), 200, DETAILS_CACHE);
    }
  }
}

/**
 * Answers one request. GET `/catalogue/search?language=&q=`, `/catalogue/trending?language=`
 * or `/catalogue/media/<movie|tv>/<tmdbId>?language=`, with `language` `fr` or `en`. Needs no
 * session. Errors are `{ error }`: 400 `bad_request`, 404 `not_found` (an unknown path or
 * Media), 405 `method_not_allowed`, 502 `unavailable` when the Catalogue couldn't answer.
 * No error is cached.
 */
export async function handleCatalogueRequest(
  req: Request,
  deps: { catalogue: CatalogueSource; today: () => string },
): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);

  const route = readRoute(new URL(req.url));
  if (route === null) return json({ error: 'not_found' }, 404);
  if (route === 'bad_request') return json({ error: 'bad_request' }, 400);

  try {
    return await answer(route, deps.catalogue, deps.today());
  } catch (e) {
    if (e instanceof CatalogueError) {
      return json({ error: e.kind }, e.kind === 'not_found' ? 404 : 502);
    }
    throw e;
  }
}
