// The Catalogue without TMDB: what sync-media answers from when TMDB_ACCESS_TOKEN is unset
// (local development, Maestro, an empty local backend). Pure, so Jest can test it. The
// Media themselves are in fixtures.ts.
import { type Catalogue, CatalogueError, type CatalogueRef } from './catalogue.ts';
import { FIXTURES } from './fixtures.ts';

/** `iso` (YYYY-MM-DD) moved by `days`, in calendar days. */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const utcToday = () => new Date().toISOString().slice(0, 10);

export function fixtureCatalogue(deps: { today?: () => string } = {}): Catalogue {
  const today = deps.today ?? utcToday;
  return {
    async fetch(ref: CatalogueRef) {
      const found = FIXTURES.find((f) => f.tmdbId === ref.tmdbId && f.mediaType === ref.mediaType);
      if (!found) {
        throw new CatalogueError('not_found', `no fixture for ${ref.mediaType} ${ref.tmdbId}`);
      }
      return {
        ref,
        title: found.title,
        posterPath: null,
        backdropPath: null,
        releaseDate: found.releaseOffset === null ? null : addDays(today(), found.releaseOffset),
        run: found.run,
      };
    },
  };
}
