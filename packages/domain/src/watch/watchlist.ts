import { type CountdownWhen, countdownWhen } from '../time/timeGrouping';
import type { MediaRow } from './entry';

const when = (w: CountdownWhen): string =>
  w.kind === 'tomorrow'
    ? 'demain'
    : w.kind === 'inWeeks'
      ? `dans ${w.weeks} sem.`
      : `dans ${'days' in w ? w.days : 0} jours`;

export function watchlistSubtitle(
  media: Pick<MediaRow, 'release_date' | 'media_type'>,
  today: string,
): string {
  const { release_date, media_type } = media;
  if (!release_date) return 'Date non annoncée';
  if (release_date <= today) return 'Disponible';
  const text = when(countdownWhen(release_date, new Date(`${today}T00:00:00`)));
  return media_type === 'movie' ? `Sort ${text}` : text;
}
