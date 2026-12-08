// The Catalogue without TMDB: what sync-media answers from when TMDB_ACCESS_TOKEN is unset
// (local development, Maestro, an empty local backend). Pure, so Jest can test it. The
// Media themselves are in fixtures.ts.
import {
  type Catalogue,
  CatalogueError,
  type CatalogueRef,
  type SeasonSnapshot,
} from './catalogue.ts';
import { FIXTURES, type FixtureSeason } from './fixtures.ts';

/** `iso` (YYYY-MM-DD) moved by `days`, in calendar days. */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const utcToday = () => new Date().toISOString().slice(0, 10);

/**
 * A fixture Season with its Episodes dated from `today`, one a week. An untitled Episode or
 * Season gets the generic name in each Language, as TMDB gives it.
 */
export function fixtureSeason(season: FixtureSeason, today: string): SeasonSnapshot {
  const { seasonNumber, episodeCount, episodeTitles, episodeTitlesEn, firstAirOffset } = season;
  const specials = seasonNumber === 0;
  return {
    seasonNumber,
    name: {
      fr: specials ? 'Épisodes spéciaux' : `Saison ${seasonNumber}`,
      en: specials ? 'Specials' : `Season ${seasonNumber}`,
    },
    isSpecial: specials,
    episodes: Array.from({ length: episodeCount }, (_, i) => ({
      episodeNumber: i + 1,
      title: {
        fr: episodeTitles[i] ?? `Épisode ${i + 1}`,
        en: episodeTitlesEn[i] ?? `Episode ${i + 1}`,
      },
      airDate: firstAirOffset === null ? null : addDays(today, firstAirOffset + i * 7),
    })),
  };
}

export function fixtureCatalogue(deps: { today?: () => string } = {}): Catalogue {
  const today = deps.today ?? utcToday;
  return {
    async fetch(ref: CatalogueRef) {
      const found = FIXTURES.find((f) => f.tmdbId === ref.tmdbId && f.mediaType === ref.mediaType);
      if (!found) {
        throw new CatalogueError('not_found', `no fixture for ${ref.mediaType} ${ref.tmdbId}`);
      }
      const day = today();
      return {
        ref,
        title: { fr: found.title, en: found.titleEn },
        // Every fixture is a French production.
        originalTitle: found.title,
        overview: { fr: found.overview, en: found.overviewEn },
        posterPath: null,
        backdropPath: null,
        releaseDate: found.releaseOffset === null ? null : addDays(day, found.releaseOffset),
        run: found.run,
        seasons: (found.seasons ?? []).map((s) => fixtureSeason(s, day)),
      };
    },
  };
}
