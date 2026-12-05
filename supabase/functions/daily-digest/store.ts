// Where the Digest reads, in Supabase. Needs a service-role client: it calls
// digest_due_users (0033) and digest_items (0036), and reads no table itself.
// Every read checks its error and throws, so a failed read never looks like "nothing out".
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { readInPages } from '../_shared/pages.ts';
import type { DigestItem, DigestStore } from './digest.ts';

type DigestItemRow = DigestItem & { user_id: string };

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
    // A page of users can have more titles out today than the Data API answers at once.
    async items(userIds) {
      const rows = await readInPages(async (from, to) => {
        const { data, error } = await admin
          .rpc('digest_items', { p_users: userIds })
          .order('user_id')
          .order('title')
          .order('entry_id')
          .range(from, to);
        if (error) throw new Error(`reading digest items failed: ${error.message}`);
        return (data ?? []) as DigestItemRow[];
      });
      const byUser: Record<string, DigestItem[]> = {};
      for (const { user_id, kind, title } of rows) {
        byUser[user_id] ??= [];
        byUser[user_id].push({ kind, title });
      }
      return byUser;
    },
  };
}
