// The Catalogue adapter for TMDB. Pure apart from the injected fetch, so Jest runs it
// against recorded responses (see catalogue.contract.test.ts).
import {
  type Catalogue,
  CatalogueError,
  type CatalogueRef,
  type MediaSnapshot,
  type Run,
  type SeasonSnapshot,
} from './catalogue.ts';

const BASE = 'https://api.themoviedb.org/3';
const POSTER = 'https://image.tmdb.org/t/p/w500';
const BACKDROP = 'https://image.tmdb.org/t/p/w780';

/** TMDB's Series `status` (always English) to the Run. Anything else is no Run. */
const RUNS: Record<string, Run> = {
  'Returning Series': 'running',
  Planned: 'unreleased',
  'In Production': 'unreleased',
  Pilot: 'unreleased',
  Ended: 'ended',
  Canceled: 'canceled',
};

interface TmdbMedia {
  title?: string;
  name?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  status?: string;
  /** A Series' Seasons, without their Episodes; Season 0 holds the Specials. */
  seasons?: { season_number: number }[];
}

interface TmdbSeason {
  name?: string;
  episodes?: { episode_number: number; name?: string; air_date?: string | null }[];
}

const image = (base: string, path: string | null | undefined) => (path ? `${base}${path}` : null);

export function tmdbCatalogue(deps: { token: string; fetch?: typeof fetch }): Catalogue {
  const doFetch = deps.fetch ?? fetch;

  async function get<T>(path: string): Promise<T> {
    let res: Response;
    try {
      res = await doFetch(`${BASE}${path}?language=fr-FR`, {
        headers: { Authorization: `Bearer ${deps.token}`, accept: 'application/json' },
      });
    } catch (e) {
      throw new CatalogueError('unavailable', `TMDB unreachable on ${path}: ${String(e)}`);
    }
    if (res.status === 404) throw new CatalogueError('not_found', `TMDB 404 on ${path}`);
    if (!res.ok) throw new CatalogueError('unavailable', `TMDB ${res.status} on ${path}`);
    try {
      return (await res.json()) as T;
    } catch (e) {
      throw new CatalogueError('unavailable', `TMDB sent an unreadable body on ${path}: ${e}`);
    }
  }

  /**
   * One Season with its Episodes. Any failure, even a 404, fails the whole fetch: the
   * Series exists, and a partial snapshot would shrink the copy.
   */
  async function season(tmdbId: number, seasonNumber: number): Promise<SeasonSnapshot> {
    const path = `/tv/${tmdbId}/season/${seasonNumber}`;
    let data: TmdbSeason;
    try {
      data = await get<TmdbSeason>(path);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      throw new CatalogueError('unavailable', `Season ${seasonNumber} failed: ${message}`);
    }
    if (!Array.isArray(data.episodes)) {
      throw new CatalogueError('unavailable', `TMDB sent no Episodes on ${path}`);
    }
    return {
      seasonNumber,
      name: data.name || (seasonNumber === 0 ? 'Épisodes spéciaux' : `Saison ${seasonNumber}`),
      isSpecial: seasonNumber === 0,
      episodes: data.episodes.map((e) => ({
        episodeNumber: e.episode_number,
        title: e.name || `Épisode ${e.episode_number}`,
        airDate: e.air_date || null,
      })),
    };
  }

  return {
    async fetch(ref: CatalogueRef): Promise<MediaSnapshot> {
      const path = `/${ref.mediaType}/${ref.tmdbId}`;
      const media = await get<TmdbMedia>(path);
      const title = ref.mediaType === 'movie' ? media.title : media.name;
      if (!title) throw new CatalogueError('unavailable', `TMDB sent no title on ${path}`);
      return {
        ref,
        title,
        posterPath: image(POSTER, media.poster_path),
        backdropPath: image(BACKDROP, media.backdrop_path),
        // TMDB sends "" for a date it doesn't have yet.
        releaseDate:
          (ref.mediaType === 'movie' ? media.release_date : media.first_air_date) || null,
        run: ref.mediaType === 'tv' ? (RUNS[media.status ?? ''] ?? null) : null,
        seasons:
          ref.mediaType === 'tv'
            ? await Promise.all(
                (media.seasons ?? []).map((s) => season(ref.tmdbId, s.season_number)),
              )
            : [],
      };
    },
  };
}
