import { releaseSubtitle } from '../time/timeGrouping';
import type { MediaRow } from './entry';

/**
 * The À voir row's subtitle on the Watchlist, on `today` (YYYY-MM-DD): « Date non annoncée » when
 * Unannounced, a countdown to a future Release Date, else « Disponible ».
 */
export function watchlistSubtitle(
  media: Pick<MediaRow, 'release_date' | 'media_type'>,
  today: string,
): string {
  const { release_date, media_type } = media;
  if (!release_date) return 'Date non annoncée';
  if (release_date <= today) return 'Disponible';
  return releaseSubtitle(
    release_date,
    media_type === 'movie' ? 'movie' : 'episode',
    undefined,
    new Date(`${today}T00:00:00`),
  );
}
