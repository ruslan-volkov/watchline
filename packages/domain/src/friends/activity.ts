import type { Tables } from '../db';
import type { MediaType } from '../media/types';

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
