import type { MediaType, WatchStatus } from '@watchline/domain';

/**
 * The analytics vocabulary: every event the app records, with its typed
 * properties. Types only; each app sends the events itself (ADR 0006).
 */

/** Where an action was taken from, so the same event can be compared by surface. */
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

/** How an episode got marked watched. */
export type MarkMode = 'next' | 'manual' | 'cascade';

/**
 * The full event vocabulary. `undefined` means the event carries no properties of
 * its own (the autocaptured person/device/app properties still ride along), so it
 * is tracked with its name alone.
 */
export interface EventProps {
  signed_up: { method: 'email' };
  signed_in: { method: 'email' };
  signed_out: undefined;
  onboarding_completed: undefined;

  entry_added: { media_type: MediaType; status: WatchStatus; tmdb_id: number; source: Surface };
  entry_status_changed: { status: WatchStatus; source: Surface };
  entry_rated: { rating: number | null; has_notes: boolean; source: Surface };
  entry_snooze_toggled: { snoozed: boolean; source: Surface };
  entry_removed: { source: Surface };

  /** `completed_entry`: this mark was the one that finished the title. */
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

  /** `scope`: what was asked for. `custom_profile`: a quality profile picked by hand. */
  download_requested: {
    media_type: MediaType;
    scope: 'movie' | 'series' | 'season' | 'episode';
    tmdb_id: number;
    result: 'requested' | 'already_downloaded';
    custom_profile: boolean;
  };
  /** `reason`: why the NAS request failed (unreachable, unauthorized, …). */
  download_failed: {
    media_type: MediaType;
    scope: 'movie' | 'series' | 'season' | 'episode';
    reason: string;
  };

  push_registration: { granted: boolean };
  setting_changed: { setting: string; value: string };
}

export type AnalyticsEvent = keyof EventProps;

/** Records one event. The app supplies it; it does nothing when analytics is off. */
export type Track = <E extends AnalyticsEvent>(
  ...args: EventProps[E] extends undefined ? [event: E] : [event: E, props: EventProps[E]]
) => void;
