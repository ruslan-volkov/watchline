import type { Tables } from '../db';
import type { MediaType } from '../media/types';

/**
 * One of a Friend's Watch Entries as Activity shows it: the Status, Rating and
 * the Media to display, ordered by `last_activity_at` (the latest Mark or
 * Status change). Paused entries never reach it: the read rules withhold them.
 */
export interface ActivityEntry
  extends Pick<
    Tables<'watch_entries'>,
    'id' | 'user_id' | 'status' | 'rating' | 'last_activity_at'
  > {
  media: {
    tmdb_id: number;
    media_type: MediaType;
    title: string;
    poster_path: string | null;
  };
}
