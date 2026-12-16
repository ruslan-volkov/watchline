import type { Enums } from '../db';

export type MediaType = Enums<'media_type'>;
export type WatchStatus = Enums<'watch_status'>;

export interface MediaSummary {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath?: string | null;
  releaseDate: string | null;
  overview?: string;
}

export interface EpisodeInfo {
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  airDate: string | null;
}

export interface SeasonSummary {
  seasonNumber: number;
  name: string;
}

export interface SeasonInfo extends SeasonSummary {
  episodes: EpisodeInfo[];
}

export interface MediaDetails extends MediaSummary {
  seasons?: SeasonSummary[];
  genres?: string[];
  runtimeMinutes?: number | null;
  seasonCount?: number | null;
  /** Raw TMDB production status — "Released", "Ended", "Canceled",
   *  "Returning Series", "In Production", "Planned". Always English, whatever
   *  the request language. */
  status?: string | null;
  lastAirDate?: string | null;
  nextEpisodeToAir?: EpisodeInfo | null;
  lastEpisodeToAir?: EpisodeInfo | null;
}

export interface ShowStatus {
  status: string | null;
  lastAirDate: string | null;
  nextEpisodeToAir: EpisodeInfo | null;
  lastEpisodeToAir: EpisodeInfo | null;
}
