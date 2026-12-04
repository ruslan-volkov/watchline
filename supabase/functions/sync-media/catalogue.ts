// The Catalogue port: what sync-media needs from the outside source of Media details.
// Kept free of Deno APIs so Jest can test it. Two adapters implement it: tmdbCatalogue.ts
// in production, fixtureCatalogue.ts when TMDB_ACCESS_TOKEN is unset.
//
// The enums are written out here rather than imported from packages/domain/src/db.ts: edge functions
// are bundled on their own and can't reach into the packages (see _shared/notify.ts).

/** media_type in the database. */
export type MediaType = 'movie' | 'tv';

/** media_run in the database (0023). A Movie has no Run. */
export type Run = 'unreleased' | 'running' | 'ended' | 'canceled';

/** How the Catalogue identifies a Media. */
export interface CatalogueRef {
  mediaType: MediaType;
  tmdbId: number;
}

/** One Episode of a Season, as the copy stores it. */
export interface EpisodeSnapshot {
  episodeNumber: number;
  title: string;
  /** YYYY-MM-DD; null when the Catalogue hasn't dated it. */
  airDate: string | null;
}

/** One Season with every Episode the Catalogue lists. Season 0 holds the Specials. */
export interface SeasonSnapshot {
  seasonNumber: number;
  name: string;
  isSpecial: boolean;
  episodes: EpisodeSnapshot[];
}

/**
 * Everything the copy stores about a Media, complete: a snapshot is never partial. A
 * Series carries every Season, or the fetch fails.
 */
export interface MediaSnapshot {
  ref: CatalogueRef;
  title: string;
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
