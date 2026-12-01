// Where the Digest reads, in Supabase. Needs a service-role client: it reads every user's
// profile and entries, and the copy of the Catalogue (SELECT granted in 0023 and 0024).
// Every read checks its error and throws, so a failed read never looks like "nothing out".
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { supabaseStore } from '../_shared/push.ts';
import type { DigestEntry, DigestProfile, DigestStore } from './digest.ts';

interface ProfileRow {
  id: string;
  digest_time: string | null;
  timezone: string | null;
}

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
    async profiles(): Promise<DigestProfile[]> {
      const { data, error } = await admin.from('profiles').select('id, digest_time, timezone');
      if (error) throw new Error(`reading profiles failed: ${error.message}`);
      return ((data ?? []) as ProfileRow[]).map((p) => ({
        id: p.id,
        digestTime: p.digest_time,
        timezone: p.timezone,
      }));
    },
    async reachable(userIds) {
      try {
        const recipients = await supabaseStore(admin).recipients(userIds, 'digest');
        return recipients.map((r) => r.user_id);
      } catch (error) {
        throw new Error(`reading recipients failed: ${(error as Error).message}`);
      }
    },
    async entries(userIds): Promise<DigestEntry[]> {
      const { data, error } = await admin
        .from('watch_entries')
        .select('user_id, status, media(id, media_type, title, release_date)')
        .in('user_id', userIds);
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
