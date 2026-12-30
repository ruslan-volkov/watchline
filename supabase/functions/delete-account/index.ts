import { createClient } from '@supabase/supabase-js';

import { supabaseAccountErasure } from '../_shared/accountErasure.ts';
import { posthogPersonsFromEnv } from '../_shared/analyticsErasure.ts';
import { supabaseCallers } from '../_shared/caller.ts';
import { withCors } from '../_shared/cors.ts';
import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { type Accounts, type AfterResponse, handleDeleteAccount } from './handler.ts';

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const accounts: Accounts = {
  callerOf: supabaseCallers(SUPABASE_URL, requiredEnv('SUPABASE_ANON_KEY')),
  ...supabaseAccountErasure(admin),
  erasePersons: posthogPersonsFromEnv(),
};

const report = errorReporter('delete-account');

const { EdgeRuntime } = globalThis as unknown as {
  EdgeRuntime: { waitUntil(work: Promise<unknown>): void };
};
const afterResponse: AfterResponse = (work) => EdgeRuntime.waitUntil(work);

Deno.serve(withCors((req) => handleDeleteAccount(req, accounts, report, afterResponse), 'POST'));
