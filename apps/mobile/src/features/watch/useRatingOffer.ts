import { useCallback, useState } from 'react';

import type { Surface } from '@/lib/events';
import type { EntryChange } from '@watchline/client';
import { justCompleted } from '@watchline/domain';
import { useEntryMutations } from './useEntryMutations';

/** The Watch Entry the Rating sheet is open for, and the title it shows. */
export interface RatingTarget {
  entryId: string;
  title: string;
}

/**
 * The Rating sheet every screen offers once an action has made an entry Completed. Pass
 * each action's EntryChange to `offer`; it opens the sheet only when that change has just
 * Completed the entry (`justCompleted`). `sheet` goes straight onto <RatingSheet>, and its
 * Save writes the Rating and notes of the entry it was opened for.
 *
 * `surface` is where the hook is mounted; it rides along on the analytics events.
 */
export function useRatingOffer(surface: Surface) {
  const { update } = useEntryMutations(surface);
  const [target, setTarget] = useState<RatingTarget | null>(null);

  const offer = useCallback((change: EntryChange, title: string) => {
    if (justCompleted(change)) setTarget({ entryId: change.entry.id, title });
  }, []);
  const close = useCallback(() => setTarget(null), []);

  const submit = async (rating: number | null, notes: string | null) => {
    if (target) await update.mutateAsync({ entryId: target.entryId, patch: { rating, notes } });
    setTarget(null);
  };

  return {
    /** The entry the sheet is open for; null while it is closed. */
    target,
    /** Opens the sheet when `change` has just made the entry Completed. */
    offer,
    /** Opens the sheet for an entry, whatever its Status (the « Noter » button). */
    open: setTarget,
    close,
    /** Props for <RatingSheet>. */
    sheet: {
      visible: target !== null,
      title: target?.title ?? '',
      onSubmit: submit,
      onSkip: close,
    },
  };
}
