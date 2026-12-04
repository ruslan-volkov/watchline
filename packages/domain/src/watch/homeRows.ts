import type { MediaType } from '../media/types';
import {
  bucketRank,
  daysUntil,
  isOverdue,
  proximityBucket,
  RECENT_WINDOW_DAYS,
  releaseSubtitle,
} from '../time/timeGrouping';
import type { EntryWithMedia } from './entry';
import type { NowWatchingCardData } from './nowWatchingCard';
import type { MarkRef } from './seriesProgress';

/** One row on Home: a Watch Entry, or the Next Episode of a Series being Watched. */
export interface HomeRow {
  key: string;
  seed: string;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  subtitle: string;
  tmdbId: number;
  mediaType: MediaType;
  /** A released Movie's media id: the row's check sets it Completed and offers a Rating. */
  movieMediaId?: string;
  /** A Series row's Next Episode. */
  episode?: MarkRef;
  /** Marks the Next Episode, once it has Aired: the row's check. Rejects when it fails. */
  markNext?: () => Promise<void>;
}

/** A Timeline row: dated, and grouped by how soon. */
export interface TimelineRow extends HomeRow {
  date: string;
  bucket: string;
}

/** A Catch-up row: the entry it sets aside when the user Pauses it. */
export interface CatchUpRow extends HomeRow {
  entryId: string;
}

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

const entryRow = (e: EntryWithMedia, key: string, subtitle: string): HomeRow => ({
  key,
  seed: `${e.media.tmdb_id}`,
  title: e.media.title,
  posterPath: e.media.poster_path,
  backdropPath: e.media.backdrop_path,
  subtitle,
  tmdbId: e.media.tmdb_id,
  mediaType: e.media.media_type,
});

const nextEpisodeRow = (c: NowWatchingCardData, key: string, subtitle: string): HomeRow => {
  const ep = c.nextEpisode;
  return {
    ...entryRow(c.entry, key, subtitle),
    episode: ep ? { seasonNumber: ep.seasonNumber, episodeNumber: ep.episodeNumber } : undefined,
    markNext: c.markNext ?? undefined,
  };
};

const isMovie = (e: EntryWithMedia) => e.media.media_type === 'movie';

/** Home has something to show: Dropped entries alone don't count (docs/adr/0003). */
export function hasHomeContent(entries: readonly EntryWithMedia[]): boolean {
  return entries.some((e) => e.status !== 'dropped');
}

/**
 * The Timeline: Watchlist titles and the Next Episode of each Series being Watched, still
 * to come or out within the recent window, by date. Older ones belong to Catch-up: a fresh
 * Episode shouldn't vanish into it the morning after it airs.
 */
export function timelineRows(
  entries: readonly EntryWithMedia[],
  cards: readonly NowWatchingCardData[],
  now: Date,
): TimelineRow[] {
  const rows: TimelineRow[] = [];
  for (const e of entries) {
    const date = e.media.release_date;
    if (e.status !== 'plan_to_watch' || e.snoozed || !date) continue;
    if (daysUntil(date, now) < -RECENT_WINDOW_DAYS) continue;
    rows.push({
      ...entryRow(
        e,
        `entry-${e.id}`,
        releaseSubtitle(date, isMovie(e) ? 'movie' : 'episode', undefined, now),
      ),
      date,
      bucket: proximityBucket(date, now),
      // Out today or earlier: the check replaces a date that would just read "today".
      movieMediaId: isMovie(e) && daysUntil(date, now) <= 0 ? e.media_id : undefined,
    });
  }
  for (const c of cards) {
    const ep = c.nextEpisode;
    if (!ep?.airDate || daysUntil(ep.airDate, now) < -RECENT_WINDOW_DAYS) continue;
    const label = `S${ep.seasonNumber}E${ep.episodeNumber}`;
    rows.push({
      ...nextEpisodeRow(c, `ep-${c.entry.id}`, releaseSubtitle(ep.airDate, 'episode', label, now)),
      date: ep.airDate,
      bucket: proximityBucket(ep.airDate, now),
    });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date));
}

/** Timeline rows by bucket, the soonest bucket first. */
export function groupByBucket(rows: readonly TimelineRow[]): [string, TimelineRow[]][] {
  const map = new Map<string, TimelineRow[]>();
  for (const row of rows) {
    const list = map.get(row.bucket) ?? [];
    list.push(row);
    map.set(row.bucket, list);
  }
  return [...map.entries()].sort((a, b) => {
    const rank = bucketRank(a[0]) - bucketRank(b[0]);
    return rank !== 0 ? rank : a[1][0].date.localeCompare(b[1][0].date);
  });
}

/**
 * Catch-up: Watchlist titles out more than RECENT_WINDOW_DAYS ago, and the Next Episode of
 * each Series being Watched once it aired that long ago. A title or Episode with no date
 * isn't out yet: it waits for one (see undatedRows).
 */
export function catchUpRows(
  entries: readonly EntryWithMedia[],
  cards: readonly NowWatchingCardData[],
  now: Date,
): CatchUpRow[] {
  const rows: CatchUpRow[] = [];
  for (const e of entries) {
    if (e.status !== 'plan_to_watch' || e.snoozed || !isOverdue(e.media.release_date, now))
      continue;
    rows.push({
      ...entryRow(e, `p-${e.id}`, isMovie(e) ? 'Sorti · à voir' : 'Dispo · à commencer'),
      entryId: e.id,
      movieMediaId: isMovie(e) ? e.media_id : undefined,
    });
  }
  for (const c of cards) {
    const ep = c.nextEpisode;
    if (!ep || !isOverdue(ep.airDate, now)) continue;
    const subtitle = `S${ep.seasonNumber}E${ep.episodeNumber} · ${ep.title}`;
    rows.push({ ...nextEpisodeRow(c, `s-${c.entry.id}`, subtitle), entryId: c.entry.id });
  }
  return rows;
}

/**
 * Waiting on the Catalogue for a date: Watchlist titles with no Release Date, and Series
 * being Watched that are waiting for a date. Neither is late, so they sit on their own
 * shelf rather than in a list by date.
 */
export function undatedRows(
  entries: readonly EntryWithMedia[],
  cards: readonly NowWatchingCardData[],
): HomeRow[] {
  const rows: HomeRow[] = [];
  for (const e of entries) {
    if (e.status !== 'plan_to_watch' || e.snoozed || e.media.release_date) continue;
    const subtitle = isMovie(e) ? 'Film · sortie non datée' : 'Série · sortie non datée';
    rows.push(entryRow(e, `u-${e.id}`, subtitle));
  }
  for (const c of cards) {
    if (!c.awaitingDate) continue;
    const ep = c.nextEpisode;
    const subtitle = ep
      ? `S${ep.seasonNumber}E${ep.episodeNumber} · date non annoncée`
      : 'À jour · suite non datée';
    rows.push(entryRow(c.entry, `uw-${c.entry.id}`, subtitle));
  }
  return rows;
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
    const { backdropPath: _, ...row } = entryRow(
      c.entry,
      `ce-${c.entry.id}`,
      `S${ep.seasonNumber}E${ep.episodeNumber}`,
    );
    items.push({ ...row, date: ep.airDate });
  }
  for (const e of entries) {
    if (e.snoozed || e.status === 'completed' || e.status === 'dropped') continue;
    if (!e.media.release_date) continue;
    // A Series being Watched shows as its Next Episode, above, not its Premiere.
    if (!isMovie(e) && e.status === 'watching') continue;
    const { backdropPath: _, ...row } = entryRow(e, `cr-${e.id}`, isMovie(e) ? 'Film' : 'Série');
    items.push({ ...row, date: e.media.release_date });
  }
  return items;
}
