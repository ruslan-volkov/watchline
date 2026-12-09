import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useEntryMutations, useTrack } from '@watchline/client';
import {
  EntryError,
  type EntryErrorCode,
  entryErrorCode,
  type MediaSummary,
  type WatchStatus,
} from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { toasts } from '../toast/appToasts';
import { mediaHref, releaseYear, type TrackedMedia } from './resultLine';
import { TrackMenu } from './TrackMenu';
import { RESULT_ATTRIBUTE } from './useSearchKeyboard';

/** A Status's colours, written out whole so Tailwind finds them. */
const statusClasses: Record<WatchStatus, string> = {
  plan_to_watch: 'bg-status-plan_to_watch-bg text-status-plan_to_watch-fg',
  watching: 'bg-status-watching-bg text-status-watching-fg',
  completed: 'bg-status-completed-bg text-status-completed-fg',
  dropped: 'bg-status-dropped-bg text-status-dropped-fg',
};

/**
 * One Media Search result: its poster, its title in the User's Language, Movie or Series and
 * its year, opening its details page. The User Tracks it from here at the Status they pick;
 * once tracked it shows their Status, and Removing it offers an Undo.
 */
export function ResultRow({
  item,
  tracked,
}: {
  item: MediaSummary;
  tracked: TrackedMedia | undefined;
}) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const { add } = useTrack('search');
  const { remove } = useEntryMutations('search');
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<EntryErrorCode | null>(null);
  const year = releaseYear(item.releaseDate);
  const kind = item.mediaType === 'tv' ? t('search.series') : t('search.movie');

  const trackAt = async (status: WatchStatus) => {
    setBusy(true);
    setRefused(null);
    try {
      await add({ summary: item, status });
    } catch (error) {
      // Any other failure shows in the query cache's toast.
      if (error instanceof EntryError) setRefused(entryErrorCode(error));
    }
    setBusy(false);
  };

  const removeTracked = async ({ mediaId, status }: TrackedMedia) => {
    setBusy(true);
    try {
      await remove.mutateAsync(mediaId);
      toasts.removed(() => {
        add({ summary: item, status }).catch(toasts.undoFailed);
      });
    } catch {
      // The query cache's toast says it failed.
    }
    setBusy(false);
  };

  return (
    <li className="flex flex-col gap-xs py-sm">
      <div className="flex items-center gap-md">
        <Link
          {...mediaHref(item)}
          {...{ [RESULT_ATTRIBUTE]: '' }}
          className="flex min-w-0 flex-1 items-center gap-md rounded focus:outline-2 focus:outline-accent"
        >
          {item.posterPath ? (
            <img
              src={item.posterPath}
              alt=""
              loading="lazy"
              className="h-18 w-12 shrink-0 rounded-poster bg-surfaceAlt object-cover"
            />
          ) : (
            <div aria-hidden="true" className="h-18 w-12 shrink-0 rounded-poster bg-surfaceAlt" />
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold text-textPrimary">{item.title}</p>
            <p className="text-sm text-textSecondary">{year ? `${kind} · ${year}` : kind}</p>
          </div>
        </Link>
        {tracked ? (
          <div className="flex shrink-0 items-center gap-sm">
            <span
              className={`rounded px-sm py-xs text-sm font-semibold ${statusClasses[tracked.status]}`}
            >
              {shared(`status.${tracked.status}`)}
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void removeTracked(tracked)}
              aria-label={t('search.remove', { title: item.title })}
              className="rounded px-sm py-xs text-textMeta hover:text-danger disabled:opacity-50"
            >
              <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4" fill="none">
                <path
                  d="M4 4l8 8M12 4l-8 8"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>
        ) : (
          <TrackMenu title={item.title} busy={busy} onTrack={(status) => void trackAt(status)} />
        )}
      </div>
      {refused ? (
        <p role="alert" className="text-sm text-danger">
          {shared(`entryError.${refused.kind}`, refused)}
        </p>
      ) : null}
    </li>
  );
}
