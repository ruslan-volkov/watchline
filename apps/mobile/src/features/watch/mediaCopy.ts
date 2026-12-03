import type { EpisodeInfo, MediaType, SeasonInfo } from '@/media/types';
import type { Enums } from '@/types/db';

/** A Series' Run, as the copy stores it. A Movie has no Run. */
export type Run = Enums<'media_run'>;

/** An Episode as the copy lists it. */
export type CopyEpisode = EpisodeInfo;

/** A Season as the copy lists it. Season 0 holds the Specials. */
export interface CopySeason extends SeasonInfo {
  episodes: CopyEpisode[];
  isSpecial: boolean;
}

/** What seriesProgress needs from a Series' copy. */
export interface SeriesCopy {
  run: Run | null;
  /** Ordered by Season number, Specials first when listed. */
  seasons: CopySeason[];
}

/** Watchline's copy of one Media, as sync-media last wrote it. */
export interface MediaCopy extends SeriesCopy {
  id: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  releaseDate: string | null;
  /** When the Catalogue last answered; null for a row from before the copy. */
  syncedAt: string | null;
}

/** The numbered Seasons of a copy, without the Specials (docs/adr/0004). */
export function numberedSeasons(copy: SeriesCopy | null): CopySeason[] {
  return (copy?.seasons ?? []).filter((s) => !s.isSpecial);
}
