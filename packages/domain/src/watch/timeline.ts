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
  episode?: MarkRef;
  check: 'episode' | 'movie' | null;
}

export interface TimelineRow extends HomeRow {
  date: string;
}

export interface GroupedTimeline {
  timeline: [string, TimelineRow[]][];
  catchUp: HomeRow[];
  undated: HomeRow[];
  byMonth: ByMonthItem[];
}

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
