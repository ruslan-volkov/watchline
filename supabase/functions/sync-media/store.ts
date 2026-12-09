// The copy in the database, through the service-role functions of 0023 and 0027. Needs a
// service-role client: signed-in users can only read `media`.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import type { CatalogueRef } from './catalogue.ts';
import { snapshotJson } from './snapshotJson.ts';
import type { Cadence, MediaRow, MediaStore } from './sync.ts';

export function supabaseMediaStore(admin: SupabaseClient): MediaStore {
  return {
    async find(target) {
      let query = admin.from('media').select('*');
      query =
        'ref' in target
          ? query.eq('tmdb_id', target.ref.tmdbId).eq('media_type', target.ref.mediaType)
          : query.eq('id', target.mediaId);
      const { data, error } = await query.maybeSingle();
      if (error) throw new Error(`reading media failed: ${error.message}`);
      return data as MediaRow | null;
    },
    async apply(snapshot) {
      const { data, error } = await admin.rpc('apply_media_snapshot', {
        p_snapshot: snapshotJson(snapshot),
      });
      if (error) throw new Error(`apply_media_snapshot failed: ${error.message}`);
      // Every column: the function returns the whole public.media row (0045).
      return data as MediaRow;
    },
    async recordFailure(ref: CatalogueRef, message: string) {
      const { data, error } = await admin.rpc('record_media_sync_failure', {
        p_tmdb_id: ref.tmdbId,
        p_media_type: ref.mediaType,
        p_error: message,
      });
      if (error) throw new Error(`record_media_sync_failure failed: ${error.message}`);
      // The whole row (0023), or one of nulls when there was no copy to keep.
      const row = data as MediaRow | null;
      return row?.id ? row : null;
    },
    async due(cadence: Cadence) {
      const { data, error } = await admin.rpc('due_media', { p_cadence: cadence });
      if (error) throw new Error(`due_media failed: ${error.message}`);
      return (data ?? []) as string[];
    },
  };
}
