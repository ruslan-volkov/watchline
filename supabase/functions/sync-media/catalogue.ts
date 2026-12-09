// The Catalogue port: what sync-media needs from the outside source of Media details.
// Kept free of Deno APIs so Jest can test it. Two adapters implement it: tmdbCatalogue.ts
// in production, fixtureCatalogue.ts when TMDB_ACCESS_TOKEN is unset. The enums below are
// copies of the database's (docs/adr/0009). Both adapters also implement CatalogueSearch
// and CatalogueDetails, which the catalogue Edge Function serves. Every text a person reads
// comes in French and in English (docs/adr/0012); inLanguage picks the one for a reader.

/** media_type in the database. */
export type MediaType = 'movie' | 'tv';

/** media_run in the database (0023). A Movie has no Run. */
export type Run = 'unreleased' | 'running' | 'ended' | 'canceled';

/** app_language in the database (0044): what Watchline speaks to a User. */
export type Language = 'fr' | 'en';

/** A text as the Catalogue gives it in each Language; null where it has none. */
export type InEachLanguage = Record<Language, string | null>;

const present = (text: string | null): text is string => text !== null && text.trim() !== '';

/** The Language that isn't `language`. */
export const otherLanguage = (language: Language): Language => (language === 'fr' ? 'en' : 'fr');

/**
 * The text for a reader of `language` (ADR 0012): theirs, else the other Language's, else
 * `lastResort` (a Media's original title). Blank counts as missing, as TMDB sends "" for a
 * text it has no translation for.
 */
export function inLanguage<T extends string | null>(
  language: Language,
  text: InEachLanguage,
  lastResort: T,
): string | T {
  const other = otherLanguage(language);
  if (present(text[language])) return text[language];
  if (present(text[other])) return text[other];
  return lastResort;
}

/** How the Catalogue identifies a Media. */
export interface CatalogueRef {
  mediaType: MediaType;
  tmdbId: number;
}

/** One Episode of a Season, as the copy stores it. */
export interface EpisodeSnapshot {
  episodeNumber: number;
  title: InEachLanguage;
  /** YYYY-MM-DD; null when the Catalogue hasn't dated it. */
  airDate: string | null;
}

/** One Season with every Episode the Catalogue lists. Season 0 holds the Specials. */
export interface SeasonSnapshot {
  seasonNumber: number;
  name: InEachLanguage;
  isSpecial: boolean;
  episodes: EpisodeSnapshot[];
}

/**
 * Everything the copy stores about a Media, complete: a snapshot is never partial. A
 * Series carries every Season, or the fetch fails.
 */
export interface MediaSnapshot {
  ref: CatalogueRef;
  title: InEachLanguage;
  /** The title in the Media's own language, the last resort for `title`. */
  originalTitle: string;
  overview: InEachLanguage;
  /** Full image URL, as the app has always stored it. */
  posterPath: string | null;
  backdropPath: string | null;
  /** A Movie's Release Date or a Series' Premiere (YYYY-MM-DD); null when Unannounced. */
  releaseDate: string | null;
  run: Run | null;
  /** Every Season of a Series, Specials included; empty for a Movie. */
  seasons: SeasonSnapshot[];
}

export type CatalogueErrorKind = 'not_found' | 'unavailable';

/** The only ways a fetch fails: the Catalogue doesn't know the Media, or couldn't answer. */
export class CatalogueError extends Error {
  constructor(
    readonly kind: CatalogueErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'CatalogueError';
  }
}

export interface Catalogue {
  /** A complete snapshot of the Media, or a CatalogueError. */
  fetch(ref: CatalogueRef): Promise<MediaSnapshot>;
}

/** A Media as a list of results shows it: a snapshot without its Run and Seasons. */
export type MediaSummarySnapshot = Omit<MediaSnapshot, 'run' | 'seasons'>;

/**
 * Media Search and Trending, which the catalogue Edge Function serves and sync-media
 * doesn't need. Each fails with a CatalogueError of kind `unavailable`.
 */
export interface CatalogueSearch {
  /** The Media whose title matches `query`, in either Language; none for a blank one. */
  search(query: string): Promise<MediaSummarySnapshot[]>;
  /** The Media trending this week. */
  trending(): Promise<MediaSummarySnapshot[]>;
}

/** An Episode as a details page names it: where it falls, its title and when it airs. */
export interface EpisodeRefSnapshot extends EpisodeSnapshot {
  seasonNumber: number;
}

/** A Season as a details page lists it: no Episodes, only how many the Catalogue lists. */
export interface SeasonSummarySnapshot extends Omit<SeasonSnapshot, 'episodes'> {
  episodeCount: number;
}

/**
 * What a Media's details page shows, read in one Language. Its texts keep the shape of
 * every Language, so `inLanguage` still falls back; the Catalogue leaves null what that one
 * read can't tell, such as a Season's name in the other Language.
 */
export interface MediaDetailsSnapshot extends MediaSummarySnapshot {
  run: Run | null;
  /** A Series' Seasons, Specials included; empty for a Movie. */
  seasons: SeasonSummarySnapshot[];
  /** A Series' last aired Episode, outside the Specials; null for a Movie. */
  lastEpisode: EpisodeRefSnapshot | null;
  /** A Series' next dated Episode, outside the Specials; null for a Movie. */
  nextEpisode: EpisodeRefSnapshot | null;
}

/**
 * Media details, which the catalogue Edge Function serves and sync-media doesn't need:
 * cheaper than a snapshot, as it reads no Season's Episodes and only one Language.
 */
export interface CatalogueDetails {
  /** The Media's details read in `language`, or a CatalogueError. */
  details(ref: CatalogueRef, language: Language): Promise<MediaDetailsSnapshot>;
}
