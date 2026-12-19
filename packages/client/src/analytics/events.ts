import type { MediaType, WatchStatus } from '@watchline/domain';

export type Surface =
  | 'home'
  | 'watchlist'
  | 'library'
  | 'search'
  | 'trending'
  | 'media_detail'
  | 'paused'
  | 'friend'
  | 'calendar'
  | 'recommendations';

export type MarkMode = 'next' | 'manual' | 'cascade';

export interface EventProps {
  signed_up: { method: 'email' };
  signed_in: { method: 'email' };
  signed_out: undefined;
  onboarding_completed: undefined;

  entry_added: { media_type: MediaType; status: WatchStatus; tmdb_id: number; source: Surface };
  entry_status_changed: { status: WatchStatus; source: Surface };
  entry_rated: { rating: number | null; has_notes: boolean; source: Surface };
  entry_pause_toggled: { paused: boolean; source: Surface };
  entry_removed: { source: Surface };

  episode_marked: { mode: MarkMode; count: number; completed_entry: boolean };
  episode_unmarked: { count: number };

  media_opened: { media_type: MediaType; tmdb_id: number; source: Surface };
  search_performed: { query_length: number; result_count: number };

  friend_request_sent: undefined;
  friend_request_accepted: undefined;

  recommendation_sent: {
    media_type: MediaType;
    tmdb_id: number;
    recipient_count: number;
    has_message: boolean;
  };
  recommendation_nudged: { has_message: boolean };
  recommendation_dismissed: undefined;

  download_requested: {
    media_type: MediaType;
    scope: 'movie' | 'series' | 'season' | 'episode';
    tmdb_id: number;
    result: 'requested' | 'already_downloaded';
    custom_profile: boolean;
  };
  download_failed: {
    media_type: MediaType;
    scope: 'movie' | 'series' | 'season' | 'episode';
    reason: string;
  };

  push_registration: { granted: boolean };
  setting_changed: { setting: string; value: string };
}

export type AnalyticsEvent = keyof EventProps;

const EVENT_NAMES = {
  signed_up: true,
  signed_in: true,
  signed_out: true,
  onboarding_completed: true,
  entry_added: true,
  entry_status_changed: true,
  entry_rated: true,
  entry_pause_toggled: true,
  entry_removed: true,
  episode_marked: true,
  episode_unmarked: true,
  media_opened: true,
  search_performed: true,
  friend_request_sent: true,
  friend_request_accepted: true,
  recommendation_sent: true,
  recommendation_nudged: true,
  recommendation_dismissed: true,
  download_requested: true,
  download_failed: true,
  push_registration: true,
  setting_changed: true,
} satisfies Record<AnalyticsEvent, true>;

export const isAnalyticsEvent = (name: unknown): name is AnalyticsEvent =>
  typeof name === 'string' && Object.hasOwn(EVENT_NAMES, name);

export type Track = <E extends AnalyticsEvent>(
  ...args: EventProps[E] extends undefined ? [event: E] : [event: E, props: EventProps[E]]
) => void;
