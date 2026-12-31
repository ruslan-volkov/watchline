import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  type EntryOutlook,
  useEntryMutations,
  useRemoveWithUndo,
  useTrack,
} from '@watchline/client';
import {
  EntryError,
  entryErrorCode,
  type EntryWithMedia,
  type WatchStatus,
} from '@watchline/domain';
import { SHARED_NAMESPACE } from '@watchline/i18n';
import { announce } from '../announce/announcements';
import { lastWatched } from '../lastWatched/lastWatched';
import type { Unavailable } from '../status/StatusMenu';
import { toasts } from '../toast/appToasts';
import { useLeavingFocus } from './LeavingFocus';

export interface EntryActions {
  status: WatchStatus;
  busy: boolean;
  unavailable: Unavailable;
  pick(status: WatchStatus, from: HTMLElement | null): void;
  pause(from: HTMLElement | null): void;
  remove(from: HTMLElement | null): void;
}

export function useEntryActions(
  entry: EntryWithMedia,
  outlook: EntryOutlook | undefined,
): EntryActions {
  const { t } = useTranslation();
  const { t: shared } = useTranslation(SHARED_NAMESPACE);
  const { setStatus } = useTrack('library');
  const { update } = useEntryMutations('library');
  const removeWithUndo = useRemoveWithUndo('library');
  const keep = useLeavingFocus();
  const [pending, setPending] = useState<WatchStatus | null>(null);
  const [refused, setRefused] = useState<Unavailable>({});
  const { media_id: mediaId, media } = entry;

  const unavailable: Unavailable =
    outlook?.canComplete === false ? { completed: t('search.notAllOut'), ...refused } : refused;

  const pick = async (next: WatchStatus, from: HTMLElement | null) => {
    keep(from);
    setPending(next);
    try {
      const change = await setStatus({ mediaId, status: next });
      lastWatched.ask(change, {
        mediaType: media.media_type,
        tmdbId: media.tmdb_id,
        title: media.title,
      });
      announce(t('search.moved', { status: shared(`status.${next}`) }));
    } catch (error) {
      if (!(error instanceof EntryError)) toasts.failed(error);
      else {
        toasts.refused(error);
        const { kind } = entryErrorCode(error);
        if (kind === 'not_all_aired') {
          setRefused((before) => ({ ...before, completed: t('search.notAllOut') }));
        }
        if (kind === 'not_aired') {
          setRefused((before) => ({ ...before, [next]: t('entryActions.notOut') }));
        }
      }
    }
    setPending(null);
  };

  return {
    status: pending ?? entry.status,
    busy: pending !== null,
    unavailable,
    pick: (next, from) => void pick(next, from),
    pause(from) {
      keep(from);
      const paused = !entry.paused;
      update.mutateAsync({ entryId: entry.id, patch: { paused } }).then(
        () =>
          announce(
            t(paused ? 'entryActions.pausedTitle' : 'entryActions.resumedTitle', {
              title: media.title,
            }),
          ),
        () => undefined,
      );
    },
    remove(from) {
      keep(from);
      const held = removeWithUndo(mediaId);
      const close = toasts.removed(held.undo, held.toastClosed);
      held.whenCancelled(close);
    },
  };
}
