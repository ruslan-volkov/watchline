import type { EpisodeInfo, MediaType, SeasonInfo } from '../media/types';
import type { Enums } from '../db';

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

/** The numbered Seasons of a copy, without the Specials: what the Season count counts. */
export function numberedSeasons(copy: SeriesCopy | null): CopySeason[] {
  return (copy?.seasons ?? []).filter((s) => !s.isSpecial);
}

/** A Series' Specials (Season 0), or null when the copy lists none (docs/adr/0004). */
export function specials(copy: SeriesCopy | null): CopySeason | null {
  return copy?.seasons.find((s) => s.isSpecial && s.episodes.length > 0) ?? null;
}

/** The sections a Series' details screen lists: its numbered Seasons, then its Specials. */
export function seasonSections(copy: SeriesCopy | null): CopySeason[] {
  const s0 = specials(copy);
  const numbered = numberedSeasons(copy);
  return s0 ? [...numbered, s0] : numbered;
}
