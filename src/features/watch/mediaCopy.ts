import type { Enums } from '@/types/db';
import type { EpisodeInfo, SeasonInfo } from '@/media/types';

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
