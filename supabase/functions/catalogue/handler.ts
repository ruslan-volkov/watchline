import { CONSENT_HEADER } from '../_shared/errorReport.ts';
import { json } from '../_shared/http.ts';
import {
  type CatalogueDetails,
  CatalogueError,
  type CatalogueSearch,
  type CatalogueSimilar,
  type EpisodeRefSnapshot,
  inLanguage,
  type Language,
  type MediaDetailsSnapshot,
  type MediaSummarySnapshot,
  type MediaType,
  type Run,
} from '../sync-media/catalogue.ts';
import { type CapDeps, checkCap } from './cap.ts';

export type { RequestCounter } from './cap.ts';

export type CatalogueSource = CatalogueSearch & CatalogueDetails & CatalogueSimilar;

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

export interface MediaDetailsResult extends MediaResult {
  status: string | null;
  seasons?: { seasonNumber: number; name: string }[];
  seasonCount?: number;
  lastAirDate?: string | null;
  lastEpisodeToAir?: EpisodeResult | null;
  nextEpisodeToAir?: EpisodeResult | null;
}

const SEARCH_CACHE = 'public, max-age=300';
const TRENDING_CACHE = 'public, max-age=3600';
const DETAILS_CACHE = 'public, max-age=86400';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': `authorization, apikey, x-client-info, content-type, ${CONSENT_HEADER}`,
};

const readableAnywhere = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  json(body, status, { ...CORS, ...headers });

function cached(body: unknown, cacheControl: string): Response {
  return readableAnywhere(body, 200, { 'Cache-Control': cacheControl });
}

const TMDB_STATUS_OF_RUN: Record<Run, string> = {
  running: 'Returning Series',
  ended: 'Ended',
  canceled: 'Canceled',
  unreleased: 'Planned',
};

const TMDB_GENERIC_NAME = {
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

function movieStatus(releaseDate: string | null, today: string): string {
  return releaseDate !== null && releaseDate <= today ? 'Released' : 'Planned';
}

function episode(e: EpisodeRefSnapshot | null, language: Language): EpisodeResult | null {
  if (e === null) return null;
  return {
    seasonNumber: e.seasonNumber,
    episodeNumber: e.episodeNumber,
    title: inLanguage(language, e.title, TMDB_GENERIC_NAME.episode[language](e.episodeNumber)),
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
      name: inLanguage(language, s.name, TMDB_GENERIC_NAME.season[language](s.seasonNumber)),
    }));
  const last = episode(media.lastEpisode, language);
  return {
    ...base,
    status: media.run === null ? null : TMDB_STATUS_OF_RUN[media.run],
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
  | { endpoint: 'details'; language: Language; mediaType: MediaType; tmdbId: number }
  | { endpoint: 'similar'; language: Language; mediaType: MediaType; tmdbId: number };

function mediaRead(path: string[]): 'details' | 'similar' | null {
  if (path.length === 3) return 'details';
  if (path.length === 4 && path[3] === 'similar') return 'similar';
  return null;
}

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
  const read = mediaRead(path);
  if (endpoint === 'media' && read !== null) {
    const [, mediaType, id] = path;
    if (mediaType !== 'movie' && mediaType !== 'tv') return 'bad_request';
    if (!/^[1-9][0-9]*$/.test(id)) return 'bad_request';
    return { endpoint: read, language, mediaType, tmdbId: Number(id) };
  }
  return null;
}

async function answer(route: Route, catalogue: CatalogueSource, today: string) {
  const { language } = route;
  switch (route.endpoint) {
    case 'search': {
      const found = await catalogue.search(route.query);
      return cached(
        found.map((m) => result(m, language)),
        SEARCH_CACHE,
      );
    }
    case 'trending': {
      const found = await catalogue.trending();
      return cached(
        found.map((m) => result(m, language)),
        TRENDING_CACHE,
      );
    }
    case 'details': {
      const { mediaType, tmdbId } = route;
      const media = await catalogue.details({ mediaType, tmdbId }, language);
      return cached(details(media, language, today), DETAILS_CACHE);
    }
    case 'similar': {
      const { mediaType, tmdbId } = route;
      const found = await catalogue.similar({ mediaType, tmdbId }, language);
      return cached(
        found.map((m) => result(m, language)),
        DETAILS_CACHE,
      );
    }
  }
}

export async function handleCatalogueRequest(
  req: Request,
  deps: { catalogue: CatalogueSource; today: () => string } & CapDeps,
): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (req.method !== 'GET') return readableAnywhere({ error: 'method_not_allowed' }, 405);

  const route = readRoute(new URL(req.url));
  if (route === null) return readableAnywhere({ error: 'not_found' }, 404);
  if (route === 'bad_request') return readableAnywhere({ error: 'bad_request' }, 400);

  const cap = await checkCap(req, deps);
  if (cap.over) {
    return readableAnywhere({ error: 'too_many_requests' }, 429, {
      'Retry-After': String(cap.retryAfterSeconds),
    });
  }

  try {
    return await answer(route, deps.catalogue, deps.today());
  } catch (e) {
    if (e instanceof CatalogueError) {
      if (e.kind !== 'not_found')
        deps.log.warn(`${route.endpoint} failed, TMDB could not answer`, { error: e });
      return readableAnywhere({ error: e.kind }, e.kind === 'not_found' ? 404 : 502);
    }
    deps.log.warn(`${route.endpoint} failed`, { error: e, withholdMessage: true });
    throw e;
  }
}
