import type { EpisodeInfo, MediaType, SeasonInfo } from '../media/types';
import type { Enums } from '../db';

export type Run = Enums<'media_run'>;

export type CopyEpisode = EpisodeInfo;

export interface CopySeason extends SeasonInfo {
  episodes: CopyEpisode[];
  isSpecial: boolean;
}

export interface SeriesCopy {
  run: Run | null;
  /** Ordered by Season number, Specials first when listed. */
  seasons: CopySeason[];
}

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

export function numberedSeasons(copy: SeriesCopy | null): CopySeason[] {
  return (copy?.seasons ?? []).filter((s) => !s.isSpecial);
}

export function specials(copy: SeriesCopy | null): CopySeason | null {
  return copy?.seasons.find((s) => s.isSpecial && s.episodes.length > 0) ?? null;
}

export function seasonSections(copy: SeriesCopy | null): CopySeason[] {
  const s0 = specials(copy);
  const numbered = numberedSeasons(copy);
  return s0 ? [...numbered, s0] : numbered;
}
