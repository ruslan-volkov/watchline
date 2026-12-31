import { createClient } from '@supabase/supabase-js';

import { supabaseAccountErasure } from '../_shared/accountErasure.ts';
import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { handleEraseInactiveUsers, warnedRecipients } from './handler.ts';
import { supabaseInactiveUsers } from './store.ts';
import { scalewayEmailFromEnv } from './warning.ts';

const CRON_SECRET = requiredEnv('CRON_SECRET');
const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
const recipients = warnedRecipients(Deno.env.get('INACTIVITY_WARNING_RECIPIENTS'));
const users = supabaseInactiveUsers(admin, recipients);
const account = supabaseAccountErasure(admin);
const send = scalewayEmailFromEnv();
const report = errorReporter('erase-inactive-users');

Deno.serve((req: Request) =>
  handleEraseInactiveUsers(req, { cronSecret: CRON_SECRET, users, account, send, report }),
);
