import type { Enums } from '../db';
import type { MediaType } from '../media/types';
import {
  type Countdown,
  compareTimelineGroups,
  countdownWhen,
  daysUntil,
  RECENT_WINDOW_DAYS,
  type TimelineGroup,
  timelineGroup,
  timelineGroupKey,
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

type EpisodeCode = { kind: 'episode'; season: number; episode: number };

export type CatchUpSubtitle =
  | { kind: 'movieOut' | 'seriesOut' }
  | (EpisodeCode & { title: string });

export type UndatedSubtitle = { kind: 'movie' | 'series' | 'upToDate' } | EpisodeCode;

export type ByMonthSubtitle = { kind: 'movie' | 'series' } | EpisodeCode;

export interface HomeRow<Subtitle = unknown> {
  key: string;
  seed: string;
  title: string;
  posterPath: string | null;
  backdropPath: string | null;
  subtitle: Subtitle;
  tmdbId: number;
  mediaType: MediaType;
  entryId: string;
  mediaId: string;
  episode?: MarkRef;
  check: 'episode' | 'movie' | null;
}

export interface TimelineRow extends HomeRow<Countdown> {
  date: string;
}

export interface TimelineSection {
  key: string;
  group: TimelineGroup;
  rows: TimelineRow[];
}

export interface GroupedTimeline {
  timeline: TimelineSection[];
  catchUp: HomeRow<CatchUpSubtitle>[];
  undated: HomeRow<UndatedSubtitle>[];
  byMonth: ByMonthItem[];
}

export interface ByMonthItem {
  key: string;
  date: string;
  seed: string;
  title: string;
  posterPath: string | null;
  subtitle: ByMonthSubtitle;
  tmdbId: number;
  mediaType: MediaType;
}

const episodeCode = (e: MarkRef): EpisodeCode => ({
  kind: 'episode',
  season: e.seasonNumber,
  episode: e.episodeNumber,
});

const row = <Subtitle>(
  item: TimelineItem,
  key: string,
  subtitle: Subtitle,
  today: string,
): HomeRow<Subtitle> => {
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
  undated: UndatedSubtitle;
  catchUp: CatchUpSubtitle;
  byMonth: ByMonthSubtitle;
}

const SUBTITLES: Record<TimelineItemKind, (episode: TimelineItem['episode']) => Subtitles> = {
  release: () => ({
    undated: { kind: 'movie' },
    catchUp: { kind: 'movieOut' },
    byMonth: { kind: 'movie' },
  }),
  premiere: () => ({
    undated: { kind: 'series' },
    catchUp: { kind: 'seriesOut' },
    byMonth: { kind: 'series' },
  }),
  episode: (episode) =>
    episode
      ? {
          undated: episodeCode(episode),
          catchUp: { ...episodeCode(episode), title: episode.title },
          byMonth: episodeCode(episode),
        }
      : {
          undated: { kind: 'upToDate' },
          catchUp: { kind: 'seriesOut' },
          byMonth: { kind: 'series' },
        },
};

const subtitles = (item: TimelineItem) => SUBTITLES[item.kind](item.episode);

const countdownSubject = (item: TimelineItem): Countdown['subject'] =>
  item.kind === 'release'
    ? { kind: 'movie' }
    : item.episode
      ? episodeCode(item.episode)
      : { kind: 'none' };

const byDateThenTitle = (a: { date: string | null; title: string }, b: typeof a) =>
  (a.date ?? '').localeCompare(b.date ?? '') || a.title.localeCompare(b.title);

export function groupTimeline(items: readonly TimelineItem[], today: string): GroupedTimeline {
  const now = new Date(`${today}T00:00:00`);
  const groups = new Map<string, TimelineSection>();
  const catchUp: HomeRow<CatchUpSubtitle>[] = [];
  const undated: HomeRow<UndatedSubtitle>[] = [];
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
      const subtitle: Countdown = {
        when: countdownWhen(date, now),
        subject: countdownSubject(item),
      };
      const group = timelineGroup(date, now);
      const key = timelineGroupKey(group);
      const section = groups.get(key) ?? { key, group, rows: [] };
      section.rows.push({ ...row(item, `t-${item.entryId}`, subtitle, today), date });
      groups.set(key, section);
    }
  }

  const timeline = [...groups.values()].sort(
    (a, b) =>
      compareTimelineGroups(a.group, b.group) || a.rows[0].date.localeCompare(b.rows[0].date),
  );
  return { timeline, catchUp, undated, byMonth };
}
