import { createClient } from '@supabase/supabase-js';

import { posthogPersonsFromEnv, supabaseErasureQueue } from '../_shared/analyticsErasure.ts';
import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { type Accounts, type AfterResponse, handleDeleteAccount } from './handler.ts';

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_ANON_KEY = requiredEnv('SUPABASE_ANON_KEY');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

/** A User keeps one avatar file; the listing reads far more than that, in one page. */
const MAX_AVATAR_FILES = 1000;

const accounts: Accounts = {
  async callerOf(authorization) {
    const caller = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authorization } },
    });
    const { data, error } = await caller.auth.getUser();
    return error || !data.user ? null : data.user.id;
  },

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
  erasePersons: posthogPersonsFromEnv(),
};

const report = errorReporter('delete-account');

const { EdgeRuntime } = globalThis as unknown as {
  EdgeRuntime: { waitUntil(work: Promise<unknown>): void };
};
const afterResponse: AfterResponse = (work) => EdgeRuntime.waitUntil(work);

Deno.serve((req: Request) => handleDeleteAccount(req, accounts, report, afterResponse));
