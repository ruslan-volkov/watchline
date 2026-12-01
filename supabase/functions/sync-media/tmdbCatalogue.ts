// The Catalogue adapter for TMDB. Pure apart from the injected fetch, so Jest runs it
// against recorded responses (see catalogue.contract.test.ts).
import {
  type Catalogue,
  CatalogueError,
  type CatalogueRef,
  type MediaSnapshot,
  type Run,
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
      };
    },
  };
}
