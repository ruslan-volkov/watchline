import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { type Surface, useRemoveWithUndo, useTrack } from '@watchline/client';
import {
  EntryError,
  type EntryErrorCode,
  entryErrorCode,
  type MediaSummary,
  type WatchStatus,
} from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { announce } from '../announce/announcements';
import { lastWatched } from '../lastWatched/lastWatched';
import type { TrackedMedia } from '../search/resultLine';
import { toasts } from '../toast/appToasts';
import { StatusMenu, type Unavailable } from './StatusMenu';

export function TitleStatus({
  item,
  tracked,
  surface,
  removable = false,
  addLabel,
  wide = false,
}: {
  item: MediaSummary;
  tracked: TrackedMedia | undefined;
  surface: Surface;
  removable?: boolean;
  addLabel?: string;
  wide?: boolean;
}) {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const { add, setStatus } = useTrack(surface);
  const removeWithUndo = useRemoveWithUndo(surface);
  const [pending, setPending] = useState<WatchStatus | null>(null);
  const [refused, setRefused] = useState<EntryErrorCode | null>(null);
  const [unavailable, setUnavailable] = useState<Unavailable>({});
  const trigger = useRef<HTMLButtonElement>(null);
  const status = pending ?? tracked?.status ?? null;

  const pick = async (next: WatchStatus) => {
    setPending(next);
    setRefused(null);
    try {
      const change = tracked
        ? await setStatus({ mediaId: tracked.mediaId, status: next })
        : await add({ summary: item, status: next });
      lastWatched.ask(change, item);
      const name = shared(`status.${next}`);
      announce(tracked ? t('search.moved', { status: name }) : t('search.added', { status: name }));
    } catch (error) {
      if (error instanceof EntryError) {
        const code = entryErrorCode(error);
        setRefused(code);
        if (code.kind === 'not_all_aired') {
          setUnavailable((before) => ({ ...before, completed: t('search.notAllOut') }));
        }
      }
    }
    setPending(null);
    trigger.current?.focus();
  };

  const remove = ({ mediaId }: TrackedMedia) => {
    trigger.current?.focus();
    const held = removeWithUndo(mediaId);
    const closeToast = toasts.removed(held.undo, held.toastClosed);
    held.whenCancelled(closeToast);
  };

  return (
    <div
      className={`flex flex-wrap items-center justify-end gap-1 ${wide ? 'w-full' : 'shrink-0'}`}
    >
      <StatusMenu
        title={item.title}
        status={status}
        unavailable={unavailable}
        busy={pending !== null}
        onPick={(next) => void pick(next)}
        addLabel={addLabel}
        wide={wide}
        triggerRef={trigger}
      />
      {removable && tracked ? (
        <button
          type="button"
          disabled={pending !== null}
          onClick={() => remove(tracked)}
          aria-label={t('search.remove', { title: item.title })}
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-destructive disabled:opacity-50"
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
      ) : null}
      {refused ? (
        <p role="alert" className="basis-full text-right text-sm text-destructive">
          {shared(`entryError.${refused.kind}`, refused)}
        </p>
      ) : null}
    </div>
  );
}
