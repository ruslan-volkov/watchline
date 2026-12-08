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
import { toasts } from '../toast/appToasts';
import { shownStatus } from './entryStatus';
import type { MediaRef } from './mediaParams';

/** The Cascade question, while it waits for the User's answer. */
export interface CascadeQuestion {
  episode: CopyEpisode;
  /** The earlier Aired Episodes not yet Marked. */
  earlier: number;
}

/** Why the database refused a change, to show where it happened. Any other failure shows in
 *  the query cache's toast. */
const refusal = (error: unknown): EntryErrorCode | null =>
  error instanceof EntryError ? entryErrorCode(error) : null;

/**
 * What the details page does with one Media, on top of `useMedia` and the Mark flow: the
 * Status shows the moment it is picked and rolls back if the change fails; Marks move at
 * once and roll back (`useMarkEpisodes`); a tap on an Episode with earlier unwatched ones
 * asks the Cascade question; a Cascade offers an Undo; a change that Completes the entry
 * offers the Rating.
 */
export function useMediaPage(ref: MediaRef) {
  const media = useMedia(ref);
  const marking = useMarkFlow(media);
  const [pending, setPending] = useState<WatchStatus | null>(null);
  const [statusRefused, setStatusRefused] = useState<EntryErrorCode | null>(null);
  const [marksRefused, setMarksRefused] = useState<EntryErrorCode | null>(null);
  const [rating, setRating] = useState<{ entryId: string } | null>(null);
  const [question, setQuestion] = useState<CascadeQuestion | null>(null);

  const saved = media.entry?.status ?? null;
  // The picked Status shows until the saved one has caught up with it.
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
    /** The Status shown: the one just picked while it is saved, then the saved one. */
    status: shownStatus(saved, pending),
    statusRefused,
    marksRefused,
    /** The entry the Rating dialog is open for. */
    rating,
    closeRating: () => setRating(null),
    /** Opens the Rating dialog on the entry, whatever its Status. */
    openRating: () => {
      if (media.entry) setRating({ entryId: media.entry.id });
    },
    rate: async (value: number | null, notes: string | null) => {
      try {
        await media.rate(value, notes);
        setRating(null);
      } catch {
        // The query cache's toast says it failed; the dialog stays open to try again.
      }
    },
    /** Tracks the Media at a Status, or moves its Status. */
    pickStatus: async (status: WatchStatus) => {
      setStatusRefused(null);
      setPending(status);
      try {
        const change = await media.setStatus(status);
        setPending(change.entry.status);
        offerRating(change);
      } catch (error) {
        setPending(null);
        setStatusRefused(refusal(error));
        // Syncing the copy first isn't a mutation, so the query cache doesn't see it fail.
        if (error instanceof MediaSyncError) toasts.failed(error);
      }
    },
    pause: () => {
      if (media.entry) media.pause(!media.entry.snoozed).catch(() => undefined);
    },
    remove: () => {
      media.remove().catch(() => undefined);
    },
    /** A click on an Episode: Unmark it, Mark it, or ask the Cascade question first. */
    tapEpisode: (episode: CopyEpisode) => {
      const tap = marking.tap(episode);
      if (tap.kind === 'unaired') return;
      if (tap.kind === 'unmark') void saveMarks(marking.unmark(episode));
      else if (tap.kind === 'mark') void markOne(episode);
      else setQuestion({ episode, earlier: tap.earlier });
    },
    /** The Cascade question, while it is open. */
    question,
    answer: (choice: 'cancel' | 'onlyThis' | 'withEarlier') => {
      const asked = question;
      setQuestion(null);
      if (!asked || choice === 'cancel') return;
      if (choice === 'onlyThis') void markOne(asked.episode);
      else void markWithEarlier(asked.episode);
    },
    /** Marks a whole Season without asking, or takes its Marks back. */
    tapSeason: (seasonNumber: number, action: 'mark' | 'unmark') => {
      void saveMarks(
        action === 'mark' ? marking.markSeason(seasonNumber) : marking.unmarkSeason(seasonNumber),
      );
    },
  };
}

export type MediaPageState = ReturnType<typeof useMediaPage>;
