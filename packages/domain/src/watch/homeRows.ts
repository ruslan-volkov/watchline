import type { MediaType } from '../media/types';
import type { EntryWithMedia } from './entry';
import type { NowWatchingCardData } from './nowWatchingCard';

/** A title on the calendar, at its date. */
export interface CalendarItem {
  key: string;
  date: string;
  seed: string;
  title: string;
  posterPath: string | null;
  subtitle: string;
  tmdbId: number;
  mediaType: MediaType;
}

const calendarRow = (e: EntryWithMedia, key: string, subtitle: string, date: string) => ({
  key,
  date,
  seed: `${e.media.tmdb_id}`,
  title: e.media.title,
  posterPath: e.media.poster_path,
  subtitle,
  tmdbId: e.media.tmdb_id,
  mediaType: e.media.media_type,
});

const isMovie = (e: EntryWithMedia) => e.media.media_type === 'movie';

/** Home has something to show: Dropped entries alone don't count (docs/adr/0003). */
export function hasHomeContent(entries: readonly EntryWithMedia[]): boolean {
  return entries.some((e) => e.status !== 'dropped');
}

/**
 * The calendar: the Next Episode of each Series being Watched (even one that aired a few
 * days ago and is still unwatched, but not the rest of the unwatched Episodes), and every
 * other dated title at its Release Date or Premiere, past and future. Paused, Completed
 * and Dropped entries are left out.
 */
export function calendarItems(
  entries: readonly EntryWithMedia[],
  cards: readonly NowWatchingCardData[],
): CalendarItem[] {
  const items: CalendarItem[] = [];
  for (const c of cards) {
    const ep = c.nextEpisode;
    if (!ep?.airDate) continue;
    items.push(
      calendarRow(
        c.entry,
        `ce-${c.entry.id}`,
        `S${ep.seasonNumber}E${ep.episodeNumber}`,
        ep.airDate,
      ),
    );
  }
  for (const e of entries) {
    if (e.snoozed || e.status === 'completed' || e.status === 'dropped') continue;
    if (!e.media.release_date) continue;
    // A Series being Watched shows as its Next Episode, above, not its Premiere.
    if (!isMovie(e) && e.status === 'watching') continue;
    items.push(calendarRow(e, `cr-${e.id}`, isMovie(e) ? 'Film' : 'Série', e.media.release_date));
  }
  return items;
}
