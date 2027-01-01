import { useEffect, useState } from 'react';

import { type EntryChange, MediaSyncError, useMarkFlow, useMedia } from '@watchline/client';
import {
  type CopyEpisode,
  EntryError,
  type EntryErrorCode,
  entryErrorCode,
  justCompleted,
  type WatchStatus,
} from '@watchline/domain';
import { lastWatched } from '../lastWatched/lastWatched';
import { toasts } from '../toast/appToasts';
import { shownStatus } from './entryStatus';
import type { MediaRef } from './mediaParams';

export interface CascadeQuestion {
  episode: CopyEpisode;
  earlier: number;
}

const refusal = (error: unknown): EntryErrorCode | null =>
  error instanceof EntryError ? entryErrorCode(error) : null;

export function useMediaPage(ref: MediaRef, title: string) {
  const media = useMedia(ref);
  const marking = useMarkFlow(media);
  const [pending, setPending] = useState<WatchStatus | null>(null);
  const [statusRefused, setStatusRefused] = useState<EntryErrorCode | null>(null);
  const [marksRefused, setMarksRefused] = useState<EntryErrorCode | null>(null);
  const [rating, setRating] = useState<{ entryId: string } | null>(null);
  const [question, setQuestion] = useState<CascadeQuestion | null>(null);

  const saved = media.entry?.status ?? null;
  useEffect(() => {
    if (pending !== null && saved === pending) setPending(null);
  }, [saved, pending]);

  const offerRating = (change: EntryChange) => {
    if (justCompleted(change)) setRating({ entryId: change.entry.id });
  };

  const saveMarks = async (save: Promise<EntryChange>) => {
    setMarksRefused(null);
    try {
      offerRating(await save);
    } catch (error) {
      setMarksRefused(refusal(error));
    }
  };

  const markOne = (episode: CopyEpisode) =>
    saveMarks(marking.mark(episode).then((marked) => marked.change));

  const markWithEarlier = async (episode: CopyEpisode) => {
    setMarksRefused(null);
    try {
      const marked = await marking.mark(episode, { withEarlier: true });
      offerRating(marked.change);
      toasts.cascaded(marked.episodes.length, () => {
        marked.undo().catch(toasts.undoFailed);
      });
    } catch (error) {
      setMarksRefused(refusal(error));
    }
  };

  return {
    media,
    status: shownStatus(saved, pending),
    busy: pending !== null,
    statusRefused,
    marksRefused,
    rating,
    openRating: () => {
      if (media.entry) setRating({ entryId: media.entry.id });
    },
    closeRating: () => setRating(null),
    rate: async (value: number | null, notes: string | null) => {
      try {
        await media.rate(value, notes);
        setRating(null);
      } catch {
        // The query cache's toast says it failed; the dialog stays open to try again.
      }
    },
    pickStatus: async (status: WatchStatus) => {
      setStatusRefused(null);
      setPending(status);
      try {
        const change = await media.setStatus(status);
        setPending(change.entry.status);
        offerRating(change);
        lastWatched.ask(change, { ...ref, title });
      } catch (error) {
        setPending(null);
        setStatusRefused(refusal(error));
        // Syncing the copy first isn't a mutation, so the query cache doesn't see it fail.
        if (error instanceof MediaSyncError) toasts.failed(error);
      }
    },
    pause: () => {
      if (media.entry) media.pause(!media.entry.paused).catch(() => undefined);
    },
    remove: (afterUndo: () => void) => {
      const held = media.removeWithUndo();
      if (!held) return;
      const closeToast = toasts.removed(() => {
        afterUndo();
        held.undo();
      }, held.toastClosed);
      held.whenCancelled(closeToast);
    },
    markNext: () => {
      const next = media.progress?.nextEpisode;
      if (next) void markOne(next);
    },
    tapEpisode: (episode: CopyEpisode) => {
      const tap = marking.tap(episode);
      if (tap.kind === 'unaired') return;
      if (tap.kind === 'unmark') void saveMarks(marking.unmark(episode));
      else if (tap.kind === 'mark') void markOne(episode);
      else setQuestion({ episode, earlier: tap.earlier });
    },
    question,
    answer: (choice: 'cancel' | 'onlyThis' | 'withEarlier') => {
      const asked = question;
      setQuestion(null);
      if (!asked || choice === 'cancel') return;
      if (choice === 'onlyThis') void markOne(asked.episode);
      else void markWithEarlier(asked.episode);
    },
    tapSeason: (seasonNumber: number, action: 'mark' | 'unmark') => {
      void saveMarks(
        action === 'mark' ? marking.markSeason(seasonNumber) : marking.unmarkSeason(seasonNumber),
      );
    },
  };
}

export type MediaPageState = ReturnType<typeof useMediaPage>;
