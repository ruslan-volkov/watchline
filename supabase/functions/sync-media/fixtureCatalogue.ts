// The Catalogue without TMDB: what sync-media answers from when TMDB_ACCESS_TOKEN is unset
// (local development, Maestro, an empty local backend). Pure, so Jest can test it. The
// Media themselves are in fixtures.ts.
import {
  type Catalogue,
  CatalogueError,
  type CatalogueDetails,
  type CatalogueRef,
  type CatalogueSearch,
  type EpisodeRefSnapshot,
  type MediaDetailsSnapshot,
  type MediaSnapshot,
  type MediaSummarySnapshot,
  type SeasonSnapshot,
} from './catalogue.ts';
import { FIXTURES, type FixtureMedia, type FixtureSeason } from './fixtures.ts';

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

/** A fixture as a list of results shows it, dated from `today`. */
function summary(found: FixtureMedia, today: string): MediaSummarySnapshot {
  return {
    ref: { mediaType: found.mediaType, tmdbId: found.tmdbId },
    title: { fr: found.title, en: found.titleEn },
    // Every fixture is a French production.
    originalTitle: found.title,
    overview: { fr: found.overview, en: found.overviewEn },
    posterPath: null,
    backdropPath: null,
    releaseDate: found.releaseOffset === null ? null : addDays(today, found.releaseOffset),
  };
}

/**
 * A snapshot's details on `today`: its Seasons without their Episodes, and the last aired
 * and next dated Episodes outside the Specials, as TMDB reports them.
 */
function detailsOf(snapshot: MediaSnapshot, today: string): MediaDetailsSnapshot {
  const dated = snapshot.seasons
    .filter((s) => !s.isSpecial)
    .flatMap((s) =>
      s.episodes.map((e): EpisodeRefSnapshot => ({ ...e, seasonNumber: s.seasonNumber })),
    )
    .filter((e) => e.airDate !== null);
  const { seasons, ...rest } = snapshot;
  return {
    ...rest,
    seasons: seasons.map(({ episodes, ...s }) => ({ ...s, episodeCount: episodes.length })),
    lastEpisode: dated.filter((e) => (e.airDate as string) <= today).at(-1) ?? null,
    nextEpisode: dated.find((e) => (e.airDate as string) > today) ?? null,
  };
}

export function fixtureCatalogue(
  deps: { today?: () => string } = {},
): Catalogue & CatalogueSearch & CatalogueDetails {
  const today = deps.today ?? utcToday;

  function snapshot(ref: CatalogueRef, day: string): MediaSnapshot {
    const found = FIXTURES.find((f) => f.tmdbId === ref.tmdbId && f.mediaType === ref.mediaType);
    if (!found) {
      throw new CatalogueError('not_found', `no fixture for ${ref.mediaType} ${ref.tmdbId}`);
    }
    return {
      ...summary(found, day),
      ref,
      run: found.run,
      seasons: (found.seasons ?? []).map((s) => fixtureSeason(s, day)),
    };
  }

  return {
    async fetch(ref: CatalogueRef) {
      return snapshot(ref, today());
    },

    /** Every fixture is in both Languages, so the one asked for changes nothing. */
    async details(ref: CatalogueRef) {
      const day = today();
      return detailsOf(snapshot(ref, day), day);
    },

    async search(query: string) {
      const q = query.trim().toLowerCase();
      if (!q) return [];
      const day = today();
      return FIXTURES.filter((f) =>
        [f.title, f.titleEn].some((title) => title.toLowerCase().includes(q)),
      ).map((f) => summary(f, day));
    },

    async trending() {
      const day = today();
      return FIXTURES.map((f) => summary(f, day));
    },
  };
}
