import { useCallback, useState } from 'react';

import { type EntryChange, type Surface, useEntryMutations } from '@watchline/client';
import { justCompleted } from '@watchline/domain';

export interface RatingTarget {
  entryId: string;
  title: string;
}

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
    target,
    offer,
    open: setTarget,
    close,
    sheet: {
      visible: target !== null,
      title: target?.title ?? '',
      onSubmit: submit,
      onSkip: close,
    },
  };
}
