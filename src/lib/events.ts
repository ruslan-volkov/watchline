import type { MediaType, WatchStatus } from '@/media/types';

/**
 * The analytics vocabulary: every event the app records, with its typed
 * properties, so a renamed event breaks the build instead of quietly splitting
 * a funnel in two. Types only — hooks record events through the `Track`
 * function the app hands them (see `ClientProvider` in `clientContext.tsx`), and only the app knows
 * where events go and whether the user consented.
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
 * The full event vocabulary. `void` means the event carries no properties of
 * its own (the autocaptured person/device/app properties still ride along).
 */
export interface EventProps {
  signed_up: { method: 'email' };
  signed_in: { method: 'email' };
  signed_out: void;
  onboarding_completed: void;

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

  friend_request_sent: void;
  friend_request_accepted: void;

  recommendation_sent: {
    media_type: MediaType;
    tmdb_id: number;
    recipient_count: number;
    has_message: boolean;
  };
  recommendation_nudged: { has_message: boolean };
  recommendation_dismissed: void;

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
  ...args: EventProps[E] extends void ? [event: E] : [event: E, props: EventProps[E]]
) => void;
