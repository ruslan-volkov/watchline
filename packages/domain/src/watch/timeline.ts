import type { Enums } from '../db';
import type { MediaType } from '../media/types';
import {
  bucketRank,
  daysUntil,
  proximityBucket,
  RECENT_WINDOW_DAYS,
  releaseSubtitle,
} from '../time/timeGrouping';
import type { MarkRef } from './seriesProgress';

/** What a Timeline item is: a Movie's Release Date, a Series' Premiere or its Next Episode. */
export type TimelineItemKind = Enums<'timeline_item_kind'>;

/**
 * One item of timeline_items() (0034): a Plan to Watch Movie at its Release Date
 * (`release`), a Plan to Watch Series at its Premiere (`premiere`), or a Watching Series at
 * its Next Episode (`episode`). `date` is null when it isn't announced; an `episode` item
 * with no `episode` is a Series the user is caught up on, waiting for more.
 */
export interface TimelineItem {
  entryId: string;
  mediaId: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  kind: TimelineItemKind;
  date: string | null;
  episode: (MarkRef & { title: string }) | null;
}

/** One row on Home, drawn from a Timeline item. */
export interface HomeRow {
  key: string;
  seed: string;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  subtitle: string;
  tmdbId: number;
  mediaType: MediaType;
  entryId: string;
  mediaId: string;
  /** An `episode` row's Next Episode. */
  episode?: MarkRef;
  /**
   * What the row's check does: Mark the Next Episode once it has Aired, or set a released
   * Movie Completed. null: the row has no check.
   */
  check: 'episode' | 'movie' | null;
}

/** A Timeline row: dated, and grouped by how soon. */
export interface TimelineRow extends HomeRow {
  date: string;
}

/** What Home shows of the Timeline items. */
export interface GroupedTimeline {
  /** Out within RECENT_WINDOW_DAYS or still to come, by proximity group, soonest first. */
  timeline: [string, TimelineRow[]][];
  /** Out more than RECENT_WINDOW_DAYS ago, oldest first. */
  catchUp: HomeRow[];
  /** Not dated yet: « Pas encore daté ». */
  undated: HomeRow[];
  /** Every dated item at its date, past and future, by date. */
  byMonth: ByMonthItem[];
}

/** A title in the Timeline by month, at its date. */
export interface ByMonthItem {
  key: string;
  date: string;
  seed: string;
  title: string;
  posterPath: string | null;
  subtitle: string;
  tmdbId: number;
  mediaType: MediaType;
}

const label = (e: MarkRef) => `S${e.seasonNumber}E${e.episodeNumber}`;

const row = (item: TimelineItem, key: string, subtitle: string, today: string): HomeRow => {
  const out = item.date !== null && item.date <= today;
  return {
    key,
    seed: `${item.tmdbId}`,
    title: item.title,
    posterPath: item.posterPath,
    backdropPath: item.backdropPath,
    subtitle,
    tmdbId: item.tmdbId,
    mediaType: item.mediaType,
    entryId: item.entryId,
    mediaId: item.mediaId,
    episode: item.episode
      ? { seasonNumber: item.episode.seasonNumber, episodeNumber: item.episode.episodeNumber }
      : undefined,
    check:
      out && item.kind === 'episode' && item.episode
        ? 'episode'
        : out && item.kind === 'release'
          ? 'movie'
          : null,
  };
};

/** A row's subtitle in each place that doesn't show its date (the Timeline does). */
interface Subtitles {
  undated: string;
  catchUp: string;
  byMonth: string;
}

const SUBTITLES: Record<TimelineItemKind, (episode: TimelineItem['episode']) => Subtitles> = {
  release: () => ({
    undated: 'Film · sortie non datée',
    catchUp: 'Sorti · à voir',
    byMonth: 'Film',
  }),
  premiere: () => ({
    undated: 'Série · sortie non datée',
    catchUp: 'Dispo · à commencer',
    byMonth: 'Série',
  }),
  episode: (episode) =>
    episode
      ? {
          undated: `${label(episode)} · date non annoncée`,
          catchUp: `${label(episode)} · ${episode.title}`,
          byMonth: label(episode),
        }
      : { undated: 'À jour · suite non datée', catchUp: '', byMonth: '' },
};

const subtitles = (item: TimelineItem) => SUBTITLES[item.kind](item.episode);

const byDateThenTitle = (a: { date: string | null; title: string }, b: typeof a) =>
  (a.date ?? '').localeCompare(b.date ?? '') || a.title.localeCompare(b.title);

/**
 * Splits the Timeline items (timeline_items()) on `today` (YYYY-MM-DD): the Timeline's
 * proximity groups, Catch-up for what came out more than RECENT_WINDOW_DAYS ago, the
 * undated shelf, and the Timeline by month (every dated item, past and future).
 */
export function groupTimeline(items: readonly TimelineItem[], today: string): GroupedTimeline {
  const now = new Date(`${today}T00:00:00`);
  const groups = new Map<string, TimelineRow[]>();
  const catchUp: HomeRow[] = [];
  const undated: HomeRow[] = [];
  const byMonth: ByMonthItem[] = [];

  for (const item of [...items].sort(byDateThenTitle)) {
    const { date } = item;
    if (date === null) {
      undated.push(row(item, `u-${item.entryId}`, subtitles(item).undated, today));
      continue;
    }
    byMonth.push({
      key: `k-${item.entryId}`,
      date,
      seed: `${item.tmdbId}`,
      title: item.title,
      posterPath: item.posterPath,
      subtitle: subtitles(item).byMonth,
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
    });
    if (daysUntil(date, now) < -RECENT_WINDOW_DAYS) {
      catchUp.push(row(item, `c-${item.entryId}`, subtitles(item).catchUp, today));
    } else {
      const subtitle = releaseSubtitle(
        date,
        item.kind === 'release' ? 'movie' : 'episode',
        item.episode ? label(item.episode) : undefined,
        now,
      );
      const bucket = proximityBucket(date, now);
      const list = groups.get(bucket) ?? [];
      list.push({ ...row(item, `t-${item.entryId}`, subtitle, today), date });
      groups.set(bucket, list);
    }
  }

  const timeline = [...groups.entries()].sort(
    (a, b) => bucketRank(a[0]) - bucketRank(b[0]) || a[1][0].date.localeCompare(b[1][0].date),
  );
  return { timeline, catchUp, undated, byMonth };
}
