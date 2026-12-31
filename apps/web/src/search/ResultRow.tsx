import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useRemoveWithUndo, useTrack } from '@watchline/client';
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
  const removeWithUndo = useRemoveWithUndo('search');
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<EntryErrorCode | null>(null);
  const removeButton = useRef<HTMLButtonElement>(null);
  const trackedHere = useRef(false);
  const year = releaseYear(item.releaseDate);
  const kind = item.mediaType === 'tv' ? t('search.series') : t('search.movie');

  const trackAt = async (status: WatchStatus) => {
    setBusy(true);
    setRefused(null);
    trackedHere.current = true;
    try {
      await add({ summary: item, status });
    } catch (error) {
      trackedHere.current = false;
      // Any other failure shows in the query cache's toast.
      if (error instanceof EntryError) setRefused(entryErrorCode(error));
    }
    setBusy(false);
  };

  useEffect(() => {
    if (!tracked || busy || !trackedHere.current) return;
    trackedHere.current = false;
    removeButton.current?.focus();
  }, [tracked, busy]);

  const removeTracked = ({ mediaId }: TrackedMedia) => {
    const held = removeWithUndo(mediaId);
    const closeToast = toasts.removed(held.undo, held.toastClosed);
    held.whenCancelled(closeToast);
  };

  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex items-center gap-3">
        <Link
          {...mediaHref(item)}
          {...{ [RESULT_ATTRIBUTE]: '' }}
          className="flex min-w-0 flex-1 items-center gap-3 rounded"
        >
          {item.posterPath ? (
            <img
              src={item.posterPath}
              alt=""
              loading="lazy"
              className="h-18 w-12 shrink-0 rounded-poster bg-muted object-cover"
            />
          ) : (
            <div aria-hidden="true" className="h-18 w-12 shrink-0 rounded-poster bg-muted" />
          )}
          <div className="min-w-0">
            <p className="truncate font-semibold text-foreground">{item.title}</p>
            <p className="text-sm text-muted-foreground">{year ? `${kind} · ${year}` : kind}</p>
          </div>
        </Link>
        {tracked ? (
          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`rounded px-2 py-1 text-sm font-semibold ${statusClasses[tracked.status]}`}
            >
              {shared(`status.${tracked.status}`)}
            </span>
            <button
              ref={removeButton}
              type="button"
              disabled={busy}
              onClick={() => removeTracked(tracked)}
              aria-label={t('search.remove', { title: item.title })}
              className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-destructive disabled:opacity-50"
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
        <p role="alert" className="text-sm text-destructive">
          {shared(`entryError.${refused.kind}`, refused)}
        </p>
      ) : null}
    </li>
  );
}
