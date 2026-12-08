// The copy in the database, through the service-role functions of 0023 and 0027. Needs a
// service-role client: signed-in users can only read `media`.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import type { CatalogueRef } from './catalogue.ts';
import { snapshotJson } from './snapshotJson.ts';
import type { Cadence, MediaStore, StoredMedia } from './sync.ts';

interface MediaRow {
  id: string;
  tmdb_id: number;
  media_type: 'movie' | 'tv';
  synced_at: string | null;
  sync_error: string | null;
}

const toStored = (row: MediaRow): StoredMedia => ({
  id: row.id,
  ref: { mediaType: row.media_type, tmdbId: row.tmdb_id },
  syncedAt: row.synced_at,
  syncError: row.sync_error,
});

export function supabaseMediaStore(admin: SupabaseClient): MediaStore {
  return {
    async find(target) {
      let query = admin.from('media').select('id, tmdb_id, media_type, synced_at, sync_error');
      query =
        'ref' in target
          ? query.eq('tmdb_id', target.ref.tmdbId).eq('media_type', target.ref.mediaType)
          : query.eq('id', target.mediaId);
      const { data, error } = await query.maybeSingle();
      if (error) throw new Error(`reading media failed: ${error.message}`);
      return data ? toStored(data as MediaRow) : null;
    },
    async apply(snapshot) {
      const { data, error } = await admin.rpc('apply_media_snapshot', {
        p_snapshot: snapshotJson(snapshot),
      });
      if (error) throw new Error(`apply_media_snapshot failed: ${error.message}`);
      return toStored(data as MediaRow);
    },
    async recordFailure(ref: CatalogueRef, message: string) {
      const { data, error } = await admin.rpc('record_media_sync_failure', {
        p_tmdb_id: ref.tmdbId,
        p_media_type: ref.mediaType,
        p_error: message,
      });
      if (error) throw new Error(`record_media_sync_failure failed: ${error.message}`);
      const row = data as MediaRow | null;
      return row?.id ? toStored(row) : null;
    },
    async due(cadence: Cadence) {
      const { data, error } = await admin.rpc('due_media', { p_cadence: cadence });
      if (error) throw new Error(`due_media failed: ${error.message}`);
      return (data ?? []) as string[];
    },
  };
}
