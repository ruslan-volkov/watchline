import type { MediaDetails, MediaSummary, MediaType, ShowStatus } from '@watchline/domain';

export interface MediaProvider {
  search(query: string): Promise<MediaSummary[]>;
  getDetails(tmdbId: number, mediaType: MediaType): Promise<MediaDetails | null>;
  getShowStatus(tmdbId: number): Promise<ShowStatus | null>;
  trending(): Promise<MediaSummary[]>;
  similar(tmdbId: number, mediaType: MediaType): Promise<MediaSummary[]>;
  getTvdbId(tmdbId: number): Promise<number | null>;
}
