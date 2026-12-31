import type { LibraryView, MediaType, WatchStatus } from '@watchline/domain';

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
  | 'recommendations'
  | 'similar_media';

export type MarkMode = 'next' | 'manual' | 'cascade';

export type ViewChange =
  | { page: 'home'; view: 'list' | 'month' }
  | { page: 'library'; view: LibraryView };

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
  view_changed: ViewChange;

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

type PropertyNames<Props> = Props extends undefined
  ? Record<string, never>
  : Record<keyof Props, true>;

export const EVENT_PROPERTIES = {
  signed_up: { method: true },
  signed_in: { method: true },
  signed_out: {},
  onboarding_completed: {},
  entry_added: { media_type: true, status: true, tmdb_id: true, source: true },
  entry_status_changed: { status: true, source: true },
  entry_rated: { rating: true, has_notes: true, source: true },
  entry_pause_toggled: { paused: true, source: true },
  entry_removed: { source: true },
  episode_marked: { mode: true, count: true, completed_entry: true },
  episode_unmarked: { count: true },
  media_opened: { media_type: true, tmdb_id: true, source: true },
  search_performed: { query_length: true, result_count: true },
  view_changed: { page: true, view: true },
  friend_request_sent: {},
  friend_request_accepted: {},
  recommendation_sent: {
    media_type: true,
    tmdb_id: true,
    recipient_count: true,
    has_message: true,
  },
  recommendation_nudged: { has_message: true },
  recommendation_dismissed: {},
  download_requested: {
    media_type: true,
    scope: true,
    tmdb_id: true,
    result: true,
    custom_profile: true,
  },
  download_failed: { media_type: true, scope: true, reason: true },
  push_registration: { granted: true },
  setting_changed: { setting: true, value: true },
} satisfies { [E in AnalyticsEvent]: PropertyNames<EventProps[E]> };

export const isAnalyticsEvent = (name: unknown): name is AnalyticsEvent =>
  typeof name === 'string' && Object.hasOwn(EVENT_PROPERTIES, name);

export type Track = <E extends AnalyticsEvent>(
  ...args: EventProps[E] extends undefined ? [event: E] : [event: E, props: EventProps[E]]
) => void;
