import type { MediaDetails, MediaSummary, MediaType, ShowStatus } from '@watchline/domain';

/**
 * The single seam between the app and the media source. The mock implements it
 * today; a real TMDB client will implement the same interface later with zero
 * UI changes.
 */
export interface MediaProvider {
  search(query: string): Promise<MediaSummary[]>;
  getDetails(tmdbId: number, mediaType: MediaType): Promise<MediaDetails | null>;
  /** Series status alone — for checking whether a finished show came back
   *  without pulling every season's episodes. */
  getShowStatus(tmdbId: number): Promise<ShowStatus | null>;
  /** Popular titles this week, for the empty search state. */
  trending(): Promise<MediaSummary[]>;
  /** The TVDB id of a series — what Sonarr identifies shows by. */
  getTvdbId(tmdbId: number): Promise<number | null>;
}
