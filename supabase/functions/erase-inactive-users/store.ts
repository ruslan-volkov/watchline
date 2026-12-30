import type { SupabaseClient } from '@supabase/supabase-js';

import type { Language } from '../_shared/notify.ts';
import type { InactiveUsers } from './inactiveUsers.ts';

interface WarningRow {
  user_id: string;
  email: string;
  language: Language;
  erase_on: string;
}

export function supabaseInactiveUsers(
  admin: SupabaseClient,
  recipients: string[] | null,
): InactiveUsers {
  return {
    async dueErasure(limit) {
      const { data, error } = await admin.rpc('inactive_users_due_erasure', { p_limit: limit });
      if (error) throw new Error(`inactive_users_due_erasure failed: ${error.message}`);
      return ((data ?? []) as { user_id: string }[]).map((row) => row.user_id);
    },
    async toWarn(limit) {
      const { data, error } = await admin.rpc('inactive_users_to_warn', {
        p_limit: limit,
        p_only_emails: recipients,
      });
      if (error) throw new Error(`inactive_users_to_warn failed: ${error.message}`);
      return ((data ?? []) as WarningRow[]).map((row) => ({
        userId: row.user_id,
        email: row.email,
        language: row.language,
        eraseOn: row.erase_on,
      }));
    },
    async recordWarning(userId, eraseOn) {
      const { error } = await admin.rpc('record_inactivity_warning', {
        p_user_id: userId,
        p_erase_on: eraseOn,
      });
      if (error) throw new Error(`record_inactivity_warning failed: ${error.message}`);
    },
  };
}
