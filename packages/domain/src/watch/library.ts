import { Constants } from '../db';
import type { MediaType, WatchStatus } from '../media/types';
import type { MediaRow, WatchEntryRow } from './entry';

export const LIBRARY_VIEWS = [
  'watching',
  'plan',
  'completed',
  'dropped',
  'paused',
  'everything',
] as const;
export type LibraryView = (typeof LIBRARY_VIEWS)[number];

export const LIBRARY_SORTS = ['changed', 'title', 'year', 'rating', 'status'] as const;
export type LibrarySort = (typeof LIBRARY_SORTS)[number];

export type LibraryFilter = MediaType | 'all';

export interface LibraryChoice {
  view: LibraryView;
  filter: LibraryFilter;
  sort: LibrarySort;
}

export type LibraryEntry = Pick<WatchEntryRow, 'status' | 'paused' | 'rating' | 'updated_at'> & {
  media: Pick<MediaRow, 'media_type' | 'title' | 'release_date'>;
};

export interface Library<E> {
  entries: E[];
  counts: Record<LibraryView, number>;
}

const ONE_STATUS: Record<LibraryView, WatchStatus | null> = {
  watching: 'watching',
  plan: 'plan_to_watch',
  completed: 'completed',
  dropped: 'dropped',
  paused: null,
  everything: null,
};

const STATUS_ORDER: readonly WatchStatus[] = Constants.public.Enums.watch_status;

export function statusOfView(view: LibraryView): WatchStatus | null {
  return ONE_STATUS[view];
}

function inView(entry: LibraryEntry, view: LibraryView): boolean {
  switch (view) {
    case 'watching':
    case 'plan':
      return entry.status === ONE_STATUS[view] && !entry.paused;
    case 'paused':
      return entry.paused && entry.status !== 'dropped';
    case 'everything':
      return true;
    default:
      return entry.status === ONE_STATUS[view];
  }
}

type Compare = (a: LibraryEntry, b: LibraryEntry) => number;

const newestChange: Compare = (a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at);

const lastWhenMissing =
  (value: (e: LibraryEntry) => number | null): Compare =>
  (a, b) => {
    const x = value(a);
    const y = value(b);
    if (x === null || y === null) return (x === null ? 1 : 0) - (y === null ? 1 : 0);
    return y - x;
  };

const yearOf = (e: LibraryEntry) =>
  e.media.release_date ? Number(e.media.release_date.slice(0, 4)) : null;

function comparerFor(sort: LibrarySort, byTitle: Compare): Compare {
  switch (sort) {
    case 'changed':
      return newestChange;
    case 'title':
      return byTitle;
    case 'year':
      return lastWhenMissing(yearOf);
    case 'rating':
      return lastWhenMissing((e) => e.rating);
    case 'status':
      return (a, b) =>
        STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || newestChange(a, b);
  }
}

export function library<E extends LibraryEntry>(
  entries: readonly E[],
  { view, filter, sort }: LibraryChoice,
  language: string,
): Library<E> {
  const collator = new Intl.Collator(language, { numeric: true });
  const byTitle: Compare = (a, b) => collator.compare(a.media.title, b.media.title);
  const filtered = entries.filter((e) => filter === 'all' || e.media.media_type === filter);
  const compare = comparerFor(sort, byTitle);
  const counts = Object.fromEntries(
    LIBRARY_VIEWS.map((one) => [one, filtered.filter((e) => inView(e, one)).length]),
  ) as Record<LibraryView, number>;
  return {
    entries: filtered.filter((e) => inView(e, view)).sort((a, b) => compare(a, b) || byTitle(a, b)),
    counts,
  };
}
