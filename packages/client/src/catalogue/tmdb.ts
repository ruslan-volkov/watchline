import type {
  EpisodeInfo,
  MediaDetails,
  MediaSummary,
  MediaType,
  SeasonInfo,
  ShowStatus,
} from '@watchline/domain';
import type { Language } from '../language/inLanguage';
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

interface TmdbSearchItem {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  overview?: string;
}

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

interface TmdbSeasonSummary {
  season_number: number;
  name: string;
  episode_count: number;
}

interface TmdbEpisode {
  season_number: number;
  episode_number: number;
  name: string;
  air_date: string | null;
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

export function createTmdbMediaProvider(token: string, language: Language): MediaProvider {
  async function tmdb<T>(path: string, params: Record<string, string> = {}): Promise<T> {
    const url = new URL(`${BASE}${path}`);
    url.searchParams.set('language', TMDB_LANGUAGE[language]);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}`, accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`TMDB ${res.status} on ${path}`);
    return res.json() as Promise<T>;
  }

  return {
    async search(query: string): Promise<MediaSummary[]> {
      const q = query.trim();
      if (!q) return [];
      const data = await tmdb<{ results: TmdbSearchItem[] }>('/search/multi', {
        query: q,
        include_adult: 'false',
        page: '1',
      });
      return data.results
        .map((r) => toSummary(r, language))
        .filter((s): s is MediaSummary => s !== null);
    },

    async trending(): Promise<MediaSummary[]> {
      const data = await tmdb<{ results: TmdbSearchItem[] }>('/trending/all/week');
      return data.results
        .map((r) => toSummary(r, language))
        .filter((s): s is MediaSummary => s !== null);
    },

    async getTvdbId(tmdbId: number): Promise<number | null> {
      const ids = await tmdb<{ tvdb_id?: number | null }>(`/tv/${tmdbId}/external_ids`);
      return ids.tvdb_id ?? null;
    },

    async getShowStatus(tmdbId: number): Promise<ShowStatus | null> {
      const show = await tmdb<{
        status?: string;
        last_air_date?: string | null;
        next_episode_to_air?: TmdbEpisode | null;
        last_episode_to_air?: TmdbEpisode | null;
      }>(`/tv/${tmdbId}`);
      return {
        status: show.status ?? null,
        lastAirDate: show.last_air_date || null,
        nextEpisodeToAir: toEpisodeOrNull(show.next_episode_to_air, language),
        lastEpisodeToAir: toEpisodeOrNull(show.last_episode_to_air, language),
      };
    },

    async getDetails(tmdbId: number, mediaType: MediaType): Promise<MediaDetails | null> {
      if (mediaType === 'movie') {
        const m = await tmdb<
          TmdbSearchItem & { runtime?: number; genres?: { name: string }[]; status?: string }
        >(`/movie/${tmdbId}`);
        const summary = toSummary(m, language, 'movie');
        if (!summary) return null;
        return {
          ...summary,
          genres: (m.genres ?? []).map((g) => g.name),
          runtimeMinutes: m.runtime ?? null,
          status: m.status ?? null,
        };
      }

      const show = await tmdb<
        TmdbSearchItem & {
          seasons?: TmdbSeasonSummary[];
          genres?: { name: string }[];
          number_of_seasons?: number;
          status?: string;
          last_air_date?: string | null;
          next_episode_to_air?: TmdbEpisode | null;
          last_episode_to_air?: TmdbEpisode | null;
        }
      >(`/tv/${tmdbId}`);
      const summary = toSummary(show, language, 'tv');
      if (!summary) return null;

      const seasonSummaries = (show.seasons ?? []).filter((s) => s.season_number >= 1);
      const seasons: SeasonInfo[] = await Promise.all(
        seasonSummaries.map(async (s) => {
          try {
            const data = await tmdb<{ episodes: TmdbEpisode[] }>(
              `/tv/${tmdbId}/season/${s.season_number}`,
            );
            const episodes = data.episodes.map((e) => toEpisode(e, language));
            return { seasonNumber: s.season_number, name: s.name, episodes };
          } catch {
            return { seasonNumber: s.season_number, name: s.name, episodes: [] };
          }
        }),
      );

      return {
        ...summary,
        seasons: seasons.filter((s) => s.episodes.length > 0),
        genres: (show.genres ?? []).map((g) => g.name),
        seasonCount: show.number_of_seasons ?? seasons.length,
        status: show.status ?? null,
        lastAirDate: show.last_air_date || null,
        nextEpisodeToAir: toEpisodeOrNull(show.next_episode_to_air, language),
        lastEpisodeToAir: toEpisodeOrNull(show.last_episode_to_air, language),
      };
    },
  };
}
