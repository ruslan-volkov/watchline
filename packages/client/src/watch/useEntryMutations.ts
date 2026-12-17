import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAnalytics, useClient, useLanguage } from '../clientContext';
import type { Surface } from '../analytics/events';
import { type EntryPatch, removeEntry, updateEntry } from './api';
import { watchKeys } from './watchKeys';

export function useEntryMutations(surface: Surface) {
  const qc = useQueryClient();
  const client = useClient();
  const track = useAnalytics();
  const language = useLanguage();

  const invalidate = () => qc.invalidateQueries({ queryKey: watchKeys.all });

  const update = useMutation({
    mutationFn: (vars: { entryId: string; patch: EntryPatch }) =>
      updateEntry(client, vars, language),
    onSuccess: (_data, vars) => {
      invalidate();
      const { patch } = vars;
      if (patch.rating !== undefined || patch.notes !== undefined) {
        track('entry_rated', {
          rating: patch.rating ?? null,
          has_notes: !!patch.notes,
          source: surface,
        });
      }
      if (patch.paused !== undefined) {
        track('entry_pause_toggled', { paused: patch.paused, source: surface });
      }
    },
  });

  const remove = useMutation({
    mutationFn: (mediaId: string) => removeEntry(client, mediaId),
    onSuccess: () => {
      invalidate();
      track('entry_removed', { source: surface });
    },
  });

  return { update, remove };
}
