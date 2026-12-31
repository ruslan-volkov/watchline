import { useTranslation } from 'react-i18next';

import type { EntryOutlook } from '@watchline/client';
import {
  type EntryWithMedia,
  type LibraryView,
  type SeasonProgress,
  statusOfView,
} from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { Poster } from '../home/Poster';
import { ProgressDots } from '../home/ProgressDots';
import { titleRow } from '../mark/markTarget';
import { MarkCheck } from '../mark/MarkCheck';
import { MediaLink } from '../media/MediaLink';
import { EntryStatus, MoreMenu } from './EntryActions';
import type { LibraryLayout } from './libraryParams';
import { type EntryActions, useEntryActions } from './useEntryActions';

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

const refOf = (entry: EntryWithMedia) => ({
  mediaType: entry.media.media_type,
  tmdbId: entry.media.tmdb_id,
});

function useKind(view: LibraryView) {
  const { t } = useTranslation(SHARED_NAMESPACE);
  const { t: web } = useTranslation();
  return (entry: EntryWithMedia) => {
    const kind = entry.media.media_type === 'movie' ? t('byMonth.movie') : t('byMonth.series');
    return entry.paused && view !== 'paused' ? `${kind} · ${web('entryActions.paused')}` : kind;
  };
}

function Mark({ entry, outlook }: { entry: EntryWithMedia; outlook: EntryOutlook | undefined }) {
  const next = outlook?.next;
  if (!next) return null;
  return (
    <MarkCheck
      target={{
        mediaId: entry.media_id,
        entryId: entry.id,
        title: entry.media.title,
        episode: next.episode,
      }}
    />
  );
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
  outlookOf: ReadonlyMap<string, EntryOutlook>;
  labelledBy: string;
}

interface ItemProps {
  entry: EntryWithMedia;
  view: LibraryView;
  progress: SeasonProgress | undefined;
  outlook: EntryOutlook | undefined;
}

function Value({
  column,
  entry,
  quiet,
  progress,
  actions,
}: {
  column: Column;
  entry: EntryWithMedia;
  quiet: boolean;
  progress: SeasonProgress | undefined;
  actions: EntryActions;
}) {
  switch (column) {
    case 'status':
      return (
        <span className="max-[639px]:hidden">
          <EntryStatus entry={entry} actions={actions} quiet={quiet} />
        </span>
      );
    case 'progress':
      return <ProgressDots progress={progress} named />;
    case 'rating':
      return <Rating rating={entry.rating} />;
    case 'year':
      return <span className="text-sm tabular-nums text-muted-foreground">{yearOf(entry)}</span>;
  }
}

function Row({ entry, view, progress, outlook }: ItemProps) {
  const kind = useKind(view);
  const actions = useEntryActions(entry, outlook);
  const quiet = statusOfView(view) !== null;
  return (
    <li
      {...titleRow(entry.media_id)}
      className="flex flex-wrap items-center gap-x-5 gap-y-1.5 rounded-2xl px-2 py-2 hover:bg-accent"
    >
      <MediaLink
        media={refOf(entry)}
        source="library"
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
      </MediaLink>
      <span className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-1.5 max-[599px]:pl-[60px]">
        {COLUMNS[view].map((column) => (
          <Value
            key={column}
            column={column}
            entry={entry}
            quiet={quiet}
            progress={progress}
            actions={actions}
          />
        ))}
        <span className="flex items-center gap-2">
          {view === 'watching' ? <Mark entry={entry} outlook={outlook} /> : null}
          <MoreMenu entry={entry} actions={actions} moves />
        </span>
      </span>
    </li>
  );
}

function Rows({ entries, view, progressOf, outlookOf, labelledBy }: Omit<TitlesProps, 'layout'>) {
  return (
    <ul aria-labelledby={labelledBy} data-layout="rows" className="flex flex-col">
      {entries.map((entry) => (
        <Row
          key={entry.id}
          entry={entry}
          view={view}
          progress={progressOf.get(entry.id)}
          outlook={outlookOf.get(entry.id)}
        />
      ))}
    </ul>
  );
}

function PosterTile({ entry, view, progress, outlook }: ItemProps) {
  const kind = useKind(view);
  const actions = useEntryActions(entry, outlook);
  const quiet = statusOfView(view) !== null;
  const year = yearOf(entry);
  return (
    <li {...titleRow(entry.media_id)} className="relative flex min-w-0 flex-col gap-1.5">
      <MediaLink
        media={refOf(entry)}
        source="library"
        className="group flex min-w-0 flex-col gap-1.5 rounded-xl"
      >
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
      </MediaLink>
      {view === 'watching' ? (
        <span className="absolute top-2 right-2">
          <Mark entry={entry} outlook={outlook} />
        </span>
      ) : null}
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <ProgressDots progress={progress} named />
        {entry.rating !== null ? <Rating rating={entry.rating} /> : null}
      </span>
      <span className="mt-auto flex min-w-0 items-center gap-1">
        <span className="flex min-w-0 flex-1">
          <EntryStatus entry={entry} actions={actions} quiet={quiet} compact />
        </span>
        <MoreMenu entry={entry} actions={actions} />
      </span>
    </li>
  );
}

function Posters({
  entries,
  view,
  progressOf,
  outlookOf,
  labelledBy,
}: Omit<TitlesProps, 'layout'>) {
  return (
    <ul
      aria-labelledby={labelledBy}
      data-layout="posters"
      className="grid grid-cols-[repeat(auto-fill,minmax(176px,1fr))] gap-x-5 gap-y-7 max-[599px]:grid-cols-2 max-[599px]:gap-x-3 max-[599px]:gap-y-6"
    >
      {entries.map((entry) => (
        <PosterTile
          key={entry.id}
          entry={entry}
          view={view}
          progress={progressOf.get(entry.id)}
          outlook={outlookOf.get(entry.id)}
        />
      ))}
    </ul>
  );
}

export function LibraryTitles({ layout, ...props }: TitlesProps) {
  return layout === 'rows' ? <Rows {...props} /> : <Posters {...props} />;
}
