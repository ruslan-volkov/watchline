import { type CountdownWhen, countdownWhen } from '../time/timeGrouping';
import type { MediaRow } from './entry';

export type WatchlistSubtitle =
  | { kind: 'unannounced' | 'available' }
  | { kind: 'countdown'; when: CountdownWhen; subject: { kind: 'movie' | 'series' } };

export function watchlistSubtitle(
  media: Pick<MediaRow, 'release_date' | 'media_type'>,
  today: string,
): WatchlistSubtitle {
  const { release_date, media_type } = media;
  if (!release_date) return { kind: 'unannounced' };
  if (release_date <= today) return { kind: 'available' };
  return {
    kind: 'countdown',
    when: countdownWhen(release_date, new Date(`${today}T00:00:00`)),
    subject: { kind: media_type === 'movie' ? 'movie' : 'series' },
  };
}
