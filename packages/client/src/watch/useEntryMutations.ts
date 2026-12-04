import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAnalytics, useClient } from '../clientContext';
import type { Surface } from '../analytics/events';
import { type EntryPatch, removeEntry, updateEntry } from './api';
import { watchKeys } from './watchKeys';

/**
 * Rate, pause and remove entries; all refresh the user's watch data. Removing is keyed by
 * the Media's id, like the other entry functions. Adding a Media and changing a Status go
 * through useTrack, useMedia and useMarkEpisodes.
 *
 * `surface` is where the hook is mounted ("search", "home", …). It rides along
 * on every analytics event from here, so the same action can be compared
 * between the places it's offered from, without each call site repeating it.
 */
export function useEntryMutations(surface: Surface) {
  const qc = useQueryClient();
  const client = useClient();
  const track = useAnalytics();

  const invalidate = () => qc.invalidateQueries({ queryKey: watchKeys.all });

  const update = useMutation({
    mutationFn: (vars: { entryId: string; patch: EntryPatch }) => updateEntry(client, vars),
    onSuccess: (_data, vars) => {
      invalidate();
      // One patch can carry several kinds of change (the rating sheet writes
      // rating + notes together), so report each dimension it touched.
      const { patch } = vars;
      if (patch.rating !== undefined || patch.notes !== undefined) {
        track('entry_rated', {
          rating: patch.rating ?? null,
          has_notes: !!patch.notes,
          source: surface,
        });
      }
      if (patch.snoozed !== undefined) {
        track('entry_snooze_toggled', { snoozed: patch.snoozed, source: surface });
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
