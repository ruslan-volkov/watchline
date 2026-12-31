import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import {
  type EntryWithMedia,
  type LibraryView,
  type SeasonProgress,
  statusOfView,
} from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { Poster } from '../home/Poster';
import { ProgressDots } from '../home/ProgressDots';
import { mediaHref } from '../search/resultLine';
import type { LibraryLayout } from './libraryParams';
import { StatusBadge } from './StatusBadge';

type Column = 'status' | 'progress' | 'rating' | 'year';

const COLUMNS: Record<LibraryView, readonly Column[]> = {
  watching: ['status', 'progress'],
  plan: ['status', 'year'],
  completed: ['status', 'rating', 'year'],
  dropped: ['status', 'progress', 'rating'],
  paused: ['status', 'progress'],
  everything: ['status', 'progress', 'rating', 'year'],
};

const yearOf = (entry: EntryWithMedia) => entry.media.release_date?.slice(0, 4) ?? null;

const hrefOf = (entry: EntryWithMedia) =>
  mediaHref({ mediaType: entry.media.media_type, tmdbId: entry.media.tmdb_id });

function useKind() {
  const { t } = useTranslation(SHARED_NAMESPACE);
  return (entry: EntryWithMedia) =>
    entry.media.media_type === 'movie' ? t('byMonth.movie') : t('byMonth.series');
}

function Rating({ rating }: { rating: number | null }) {
  const { t, i18n } = useTranslation();
  if (rating === null)
    return <span className="text-sm text-muted-foreground">{t('library.unrated')}</span>;
  const shown = new Intl.NumberFormat(i18n.language).format(rating);
  return (
    <span className="whitespace-nowrap text-sm font-bold tabular-nums">
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        <span className="text-star before:content-['★']" />
        {shown}
      </span>
      <span className="sr-only">{t('library.rated', { rating: shown })}</span>
    </span>
  );
}

interface TitlesProps {
  entries: readonly EntryWithMedia[];
  view: LibraryView;
  layout: LibraryLayout;
  progressOf: ReadonlyMap<string, SeasonProgress>;
  labelledBy: string;
}

function Value({
  column,
  entry,
  quiet,
  progress,
}: {
  column: Column;
  entry: EntryWithMedia;
  quiet: boolean;
  progress: SeasonProgress | undefined;
}) {
  switch (column) {
    case 'status':
      return <StatusBadge status={entry.status} quiet={quiet} />;
    case 'progress':
      return <ProgressDots progress={progress} named />;
    case 'rating':
      return <Rating rating={entry.rating} />;
    case 'year':
      return <span className="text-sm tabular-nums text-muted-foreground">{yearOf(entry)}</span>;
  }
}

function Rows({ entries, view, progressOf, labelledBy }: Omit<TitlesProps, 'layout'>) {
  const kind = useKind();
  const quiet = statusOfView(view) !== null;
  return (
    <ul aria-labelledby={labelledBy} data-layout="rows" className="flex flex-col">
      {entries.map((entry) => (
        <li
          key={entry.id}
          className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-2xl px-2 py-2 hover:bg-accent"
        >
          <Link
            {...hrefOf(entry)}
            className="group flex min-w-0 flex-1 basis-60 items-center gap-3 rounded-xl"
          >
            <Poster
              title={entry.media.title}
              posterPath={entry.media.poster_path}
              className="w-12 shrink-0 rounded-lg"
            />
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-bold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-3">
                {entry.media.title}
              </span>
              <span className="truncate text-sm text-muted-foreground">{kind(entry)}</span>
            </span>
          </Link>
          <span className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1.5 max-[599px]:pl-[60px]">
            {COLUMNS[view].map((column) => (
              <Value
                key={column}
                column={column}
                entry={entry}
                quiet={quiet}
                progress={progressOf.get(entry.id)}
              />
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Posters({ entries, view, progressOf, labelledBy }: Omit<TitlesProps, 'layout'>) {
  const kind = useKind();
  const quiet = statusOfView(view) !== null;
  return (
    <ul
      aria-labelledby={labelledBy}
      data-layout="posters"
      className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-x-4 gap-y-6 max-[399px]:grid-cols-2"
    >
      {entries.map((entry) => {
        const year = yearOf(entry);
        return (
          <li key={entry.id} className="flex min-w-0 flex-col gap-1.5">
            <Link {...hrefOf(entry)} className="group flex min-w-0 flex-col gap-1.5 rounded-xl">
              <Poster
                title={entry.media.title}
                posterPath={entry.media.poster_path}
                className="rounded-poster"
              />
              <span className="truncate font-bold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-3">
                {entry.media.title}
              </span>
              <span className="truncate text-sm text-muted-foreground">
                {year ? `${kind(entry)} · ${year}` : kind(entry)}
              </span>
            </Link>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <StatusBadge status={entry.status} quiet={quiet} />
              {entry.rating !== null ? <Rating rating={entry.rating} /> : null}
            </span>
            <ProgressDots progress={progressOf.get(entry.id)} named />
          </li>
        );
      })}
    </ul>
  );
}

export function LibraryTitles({ layout, ...props }: TitlesProps) {
  return layout === 'rows' ? <Rows {...props} /> : <Posters {...props} />;
}
