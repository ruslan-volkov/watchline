import type {
  EpisodeInfo,
  Enums,
  MediaDetails,
  MediaSummary,
  MediaType,
  SeasonInfo,
} from '@watchline/domain';

import type { MediaProvider } from './mediaProvider';

type Language = Enums<'app_language'>;

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';
const isTextOrNull = (value: unknown): value is string | null => value === null || isText(value);
const isCount = (value: unknown): value is number => Number.isInteger(value);

function notMedia(what: string, value: unknown): never {
  throw new Error(
    `The catalogue function sent ${what} that is not a Media: ${JSON.stringify(value)}`,
  );
}

function summaryFrom(value: unknown): MediaSummary {
  if (
    !isObject(value) ||
    !isCount(value.tmdbId) ||
    (value.mediaType !== 'movie' && value.mediaType !== 'tv') ||
    !isText(value.title) ||
    !isTextOrNull(value.posterPath) ||
    !isTextOrNull(value.backdropPath) ||
    !isTextOrNull(value.releaseDate) ||
    (value.overview !== undefined && !isText(value.overview))
  ) {
    return notMedia('a result', value);
  }
  return {
    tmdbId: value.tmdbId,
    mediaType: value.mediaType,
    title: value.title,
    posterPath: value.posterPath,
    backdropPath: value.backdropPath,
    releaseDate: value.releaseDate,
    ...(value.overview === undefined ? {} : { overview: value.overview }),
  };
}

function episodeFrom(value: unknown): EpisodeInfo {
  if (
    !isObject(value) ||
    !isCount(value.seasonNumber) ||
    !isCount(value.episodeNumber) ||
    !isText(value.title) ||
    !isTextOrNull(value.airDate)
  ) {
    return notMedia('an Episode', value);
  }
  return {
    seasonNumber: value.seasonNumber,
    episodeNumber: value.episodeNumber,
    title: value.title,
    airDate: value.airDate,
  };
}

const episodeOrNull = (value: unknown) =>
  value === null || value === undefined ? null : episodeFrom(value);

function seasonFrom(value: unknown): SeasonInfo {
  if (
    !isObject(value) ||
    !isCount(value.seasonNumber) ||
    !isText(value.name) ||
    !Array.isArray(value.episodes)
  ) {
    return notMedia('a Season', value);
  }
  return {
    seasonNumber: value.seasonNumber,
    name: value.name,
    episodes: value.episodes.map(episodeFrom),
  };
}

function detailsFrom(value: unknown): MediaDetails {
  const summary = summaryFrom(value);
  const details = value as Json;
  if (!isTextOrNull(details.status ?? null)) return notMedia('details', value);
  const status = (details.status ?? null) as string | null;
  if (summary.mediaType === 'movie') return { ...summary, status };
  if (
    !Array.isArray(details.seasons) ||
    !isCount(details.seasonCount) ||
    !isTextOrNull(details.lastAirDate ?? null)
  ) {
    return notMedia('details', value);
  }
  return {
    ...summary,
    status,
    seasons: details.seasons.map(seasonFrom),
    seasonCount: details.seasonCount,
    lastAirDate: (details.lastAirDate ?? null) as string | null,
    lastEpisodeToAir: episodeOrNull(details.lastEpisodeToAir),
    nextEpisodeToAir: episodeOrNull(details.nextEpisodeToAir),
  };
}

function listFrom(value: unknown): MediaSummary[] {
  if (!Array.isArray(value)) return notMedia('a list', value);
  return value.map(summaryFrom);
}

/**
 * The Catalogue read through the catalogue Edge Function, in `language`: the web's, so the
 * TMDB token never ships in a browser (docs/adr/0005). It sends only the anon key; no
 * session is needed. The phone keeps its direct TMDB provider until #55 says otherwise.
 *
 * The function has no TVDB ids, which only the phone's NAS needs, so `getTvdbId` fails.
 */
export function createCatalogueFunctionProvider({
  supabaseUrl,
  anonKey,
  language,
}: {
  supabaseUrl: string;
  anonKey: string;
  language: Language;
}): MediaProvider {
  /** The function's answer at `path`, or null on a 404; any other failure throws. */
  async function get(path: string, params: Record<string, string> = {}): Promise<unknown> {
    const query = new URLSearchParams({ language, ...params });
    const res = await fetch(`${supabaseUrl}/functions/v1/catalogue${path}?${query}`, {
      method: 'GET',
      headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}` },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`The catalogue function answered ${res.status} on ${path}`);
    return res.json();
  }

  async function getDetails(tmdbId: number, mediaType: MediaType): Promise<MediaDetails | null> {
    const body = await get(`/media/${mediaType}/${tmdbId}`);
    return body === null ? null : detailsFrom(body);
  }

  return {
    async search(query) {
      const q = query.trim();
      if (!q) return [];
      return listFrom(await get('/search', { q }));
    },

    async trending() {
      return listFrom(await get('/trending'));
    },

    getDetails,

    async getShowStatus(tmdbId) {
      const details = await getDetails(tmdbId, 'tv');
      if (!details) return null;
      return {
        status: details.status ?? null,
        lastAirDate: details.lastAirDate ?? null,
        lastEpisodeToAir: details.lastEpisodeToAir ?? null,
        nextEpisodeToAir: details.nextEpisodeToAir ?? null,
      };
    },

    async getTvdbId() {
      throw new Error('The catalogue function has no TVDB ids: only the phone’s NAS uses them');
    },
  };
}
