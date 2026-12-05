// Where the Digest reads, in Supabase. Needs a service-role client: it calls
// digest_due_users (0033), reads due users' entries, and the copy of the Catalogue (SELECT
// granted in 0023 and 0024).
// Every read checks its error and throws, so a failed read never looks like "nothing out".
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import type { DigestEntry, DigestStore } from './digest.ts';

interface EntryRow {
  user_id: string;
  status: string;
  media: {
    id: string;
    media_type: 'movie' | 'tv';
    title: string;
    release_date: string | null;
  } | null;
}

export function supabaseDigestStore(admin: SupabaseClient): DigestStore {
  return {
    async dueUsers(after, pageSize) {
      const { data, error } = await admin.rpc('digest_due_users', {
        after,
        page_size: pageSize,
      });
      if (error) throw new Error(`reading due users failed: ${error.message}`);
      return ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
    },
    async entries(userId): Promise<DigestEntry[]> {
      const { data, error } = await admin
        .from('watch_entries')
        .select('user_id, status, media(id, media_type, title, release_date)')
        .eq('user_id', userId);
      if (error) throw new Error(`reading watch entries failed: ${error.message}`);
      return ((data ?? []) as unknown as EntryRow[]).map((e) => ({
        userId: e.user_id,
        status: e.status,
        media: e.media && {
          id: e.media.id,
          mediaType: e.media.media_type,
          title: e.media.title,
          releaseDate: e.media.release_date,
        },
      }));
    },
    async seriesAiringOn(mediaIds, day) {
      const { data, error } = await admin
        .from('episodes')
        .select('media_id')
        .in('media_id', mediaIds)
        .eq('air_date', day);
      if (error) throw new Error(`reading episodes failed: ${error.message}`);
      return [...new Set(((data ?? []) as { media_id: string }[]).map((e) => e.media_id))];
    },
  };
}
