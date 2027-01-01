import type {
  EpisodeInfo,
  MediaDetails,
  MediaSummary,
  MediaType,
  ShowStatus,
} from '@watchline/domain';
import * as v from 'valibot';

import type { Language } from '../language/inLanguage';
import { CATALOGUE_TIMEOUT_MS, decodeCatalogueReply, readCatalogueReply } from './catalogueReply';
import { CatalogueReplyError } from './catalogueReplyError';
import type { MediaProvider } from './mediaProvider';

const BASE = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/w500';
const BACKDROP = 'https://image.tmdb.org/t/p/w780';

const TMDB_LANGUAGE: Record<Language, string> = { fr: 'fr-FR', en: 'en-US' };

const GENERIC_NAME = {
  untitled: { fr: 'Sans titre', en: 'Untitled' },
  episode: { fr: (n: number) => `Épisode ${n}`, en: (n: number) => `Episode ${n}` },
} satisfies Record<string, Record<Language, unknown>>;

function posterUrl(path: string | null | undefined): string | null {
  return path ? `${IMG}${path}` : null;
}

const MaybeText = v.nullish(v.string());
const MaybeCount = v.nullish(v.number());

const searchItemEntries = {
  id: v.number(),
  media_type: MaybeText,
  title: MaybeText,
  name: MaybeText,
  poster_path: MaybeText,
  backdrop_path: MaybeText,
  release_date: MaybeText,
  first_air_date: MaybeText,
  overview: MaybeText,
};

const TmdbSearchItem = v.object(searchItemEntries);

type TmdbSearchItem = v.InferOutput<typeof TmdbSearchItem>;

const Results = v.object({ results: v.array(TmdbSearchItem) });

const TmdbEpisode = v.object({
  season_number: v.number(),
  episode_number: v.number(),
  name: MaybeText,
  air_date: MaybeText,
});

type TmdbEpisode = v.InferOutput<typeof TmdbEpisode>;

const showStatusEntries = {
  status: MaybeText,
  last_air_date: MaybeText,
  next_episode_to_air: v.nullish(TmdbEpisode),
  last_episode_to_air: v.nullish(TmdbEpisode),
};

const TmdbShowStatus = v.object(showStatusEntries);

const Genres = v.nullish(v.array(v.object({ name: v.string() })));

const Movie = v.object({
  ...searchItemEntries,
  runtime: MaybeCount,
  genres: Genres,
  status: MaybeText,
});

const Show = v.object({
  ...searchItemEntries,
  ...showStatusEntries,
  seasons: v.nullish(v.array(v.object({ season_number: v.number() }))),
  genres: Genres,
  number_of_seasons: MaybeCount,
});

const ExternalIds = v.object({ tvdb_id: MaybeCount });

function toSummary(
  item: TmdbSearchItem,
  language: Language,
  forced?: MediaType,
): MediaSummary | null {
  const mediaType = (forced ?? item.media_type) as MediaType | undefined;
  if (mediaType !== 'movie' && mediaType !== 'tv') return null;
  return {
    tmdbId: item.id,
    mediaType,
    title:
      (mediaType === 'movie' ? item.title : item.name) ??
      item.title ??
      item.name ??
      GENERIC_NAME.untitled[language],
    posterPath: posterUrl(item.poster_path),
    backdropPath: item.backdrop_path ? `${BACKDROP}${item.backdrop_path}` : null,
    // TMDB sends "" (not null) for unannounced dates, and "" is not a valid
    // Postgres date — collapse it to null.
    releaseDate: item.release_date || item.first_air_date || null,
    overview: item.overview || undefined,
  };
}

function toEpisode(e: TmdbEpisode, language: Language): EpisodeInfo {
  return {
    seasonNumber: e.season_number,
    episodeNumber: e.episode_number,
    title: e.name || GENERIC_NAME.episode[language](e.episode_number),
    airDate: e.air_date || null,
  };
}

const toEpisodeOrNull = (e: TmdbEpisode | null | undefined, language: Language) =>
  e ? toEpisode(e, language) : null;

async function nullWhenUnknown<T>(reply: Promise<T>): Promise<T | null> {
  try {
    return await reply;
  } catch (error) {
    if (error instanceof CatalogueReplyError && error.status === 404) return null;
    throw error;
  }
}

export function createTmdbMediaProvider(
  token: string,
  language: Language,
  timeoutMs = CATALOGUE_TIMEOUT_MS,
): MediaProvider {
  async function tmdb<S extends v.GenericSchema>(
    schema: S,
    path: string,
    params: Record<string, string> = {},
  ): Promise<v.InferOutput<S>> {
    const url = new URL(`${BASE}${path}`);
    url.searchParams.set('language', TMDB_LANGUAGE[language]);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

    const signal = AbortSignal.timeout(timeoutMs);
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}`, accept: 'application/json' },
      signal,
    });
    if (!res.ok) throw new CatalogueReplyError('http', `TMDB ${res.status} on ${path}`, res.status);
    return decodeCatalogueReply(schema, await readCatalogueReply(res, path, signal));
  }

  return {
    async search(query: string): Promise<MediaSummary[]> {
      const q = query.trim();
      if (!q) return [];
      const data = await tmdb(Results, '/search/multi', {
        query: q,
        include_adult: 'false',
        page: '1',
      });
      return data.results
        .map((r) => toSummary(r, language))
        .filter((s): s is MediaSummary => s !== null);
    },

    async trending(): Promise<MediaSummary[]> {
      const data = await tmdb(Results, '/trending/all/week');
      return data.results
        .map((r) => toSummary(r, language))
        .filter((s): s is MediaSummary => s !== null);
    },

    async similar(tmdbId: number, mediaType: MediaType): Promise<MediaSummary[]> {
      const data = await nullWhenUnknown(
        tmdb(Results, `/${mediaType}/${tmdbId}/recommendations`, { page: '1' }),
      );
      return (data?.results ?? [])
        .map((r) => toSummary(r, language, mediaType))
        .filter((s): s is MediaSummary => s !== null);
    },

    async getTvdbId(tmdbId: number): Promise<number | null> {
      const ids = await tmdb(ExternalIds, `/tv/${tmdbId}/external_ids`);
      return ids.tvdb_id ?? null;
    },

    async getShowStatus(tmdbId: number): Promise<ShowStatus | null> {
      const show = await tmdb(TmdbShowStatus, `/tv/${tmdbId}`);
      return {
        status: show.status ?? null,
        lastAirDate: show.last_air_date || null,
        nextEpisodeToAir: toEpisodeOrNull(show.next_episode_to_air, language),
        lastEpisodeToAir: toEpisodeOrNull(show.last_episode_to_air, language),
      };
    },

    async getDetails(tmdbId: number, mediaType: MediaType): Promise<MediaDetails | null> {
      if (mediaType === 'movie') {
        const m = await nullWhenUnknown(tmdb(Movie, `/movie/${tmdbId}`));
        if (!m) return null;
        const summary = toSummary(m, language, 'movie');
        if (!summary) return null;
        return {
          ...summary,
          genres: (m.genres ?? []).map((g) => g.name),
          runtimeMinutes: m.runtime ?? null,
          status: m.status ?? null,
        };
      }

      const show = await nullWhenUnknown(tmdb(Show, `/tv/${tmdbId}`));
      if (!show) return null;
      const summary = toSummary(show, language, 'tv');
      if (!summary) return null;

      const numberedSeasons = (show.seasons ?? []).filter((s) => s.season_number >= 1);

      return {
        ...summary,
        genres: (show.genres ?? []).map((g) => g.name),
        seasonCount: show.number_of_seasons ?? numberedSeasons.length,
        status: show.status ?? null,
        lastAirDate: show.last_air_date || null,
        nextEpisodeToAir: toEpisodeOrNull(show.next_episode_to_air, language),
        lastEpisodeToAir: toEpisodeOrNull(show.last_episode_to_air, language),
      };
    },
  };
}
