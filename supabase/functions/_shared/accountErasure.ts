import type { SupabaseClient } from '@supabase/supabase-js';

import { type ErasureQueue, supabaseErasureQueue } from './analyticsErasure.ts';

const MAX_AVATAR_FILES = 1000;

export interface AccountErasure {
  removeAvatars(userId: string): Promise<void>;
  deleteUser(userId: string): Promise<void>;
  erasureQueue: ErasureQueue;
}

export async function eraseAccount(userId: string, account: AccountErasure): Promise<void> {
  await account.removeAvatars(userId);
  await account.erasureQueue.queue(userId);
  await account.deleteUser(userId);
}

export function supabaseAccountErasure(admin: SupabaseClient): AccountErasure {
  return {
    async removeAvatars(userId) {
      const bucket = admin.storage.from('avatars');
      const { data: files, error } = await bucket.list(userId, { limit: MAX_AVATAR_FILES });
      if (error) throw error;
      if (files.length === 0) return;
      const { error: removeError } = await bucket.remove(files.map((f) => `${userId}/${f.name}`));
      if (removeError) throw removeError;
    },

    async deleteUser(userId) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) throw error;
    },

    erasureQueue: supabaseErasureQueue(admin),
  };
}
