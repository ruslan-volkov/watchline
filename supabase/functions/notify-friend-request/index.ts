import { createClient } from '@supabase/supabase-js';

import { requireCaller, supabaseCallers } from '../_shared/caller.ts';
import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { json } from '../_shared/http.ts';
import { createLog } from '../_shared/log.ts';
import { notifier } from '../_shared/push.ts';
import { friendRequestMessage } from './message.ts';

const log = createLog('notify-friend-request');
const report = errorReporter('notify-friend-request');

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');
const callerOf = supabaseCallers(SUPABASE_URL, requiredEnv('SUPABASE_ANON_KEY'));

Deno.serve(async (req: Request) => {
  const checked = await requireCaller(req, callerOf);
  if ('refusal' in checked) return checked.refusal;
  const user = checked.caller;

  let addresseeId: string | null = null;
  try {
    const body = await req.json();
    addresseeId = typeof body?.addresseeId === 'string' ? body.addresseeId : null;
  } catch (_e) {
    addresseeId = null;
  }
  if (!addresseeId) return json({ error: 'addresseeId required' }, 400);

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const { data: friendship, error: friendshipError } = await admin
    .from('friendships')
    .select('id')
    .eq('user_id', user.id)
    .eq('friend_id', addresseeId)
    .eq('status', 'pending')
    .maybeSingle();
  if (friendshipError) {
    log.error('could not read the friendship', { error: friendshipError });
    report(friendshipError, { status: 500, request: req, userId: user.id });
    return json({ error: 'internal error' }, 500);
  }
  if (!friendship) return json({ error: 'no pending request' }, 403);

  // A missing username shouldn't cost the addressee their Notification, so a failed read
  // is logged and the message goes out anyway.
  const { data: sender, error: senderError } = await admin
    .from('profiles')
    .select('username')
    .eq('id', user.id)
    .maybeSingle();
  if (senderError) log.error('could not read the sender', { error: senderError });

  try {
    const message = friendRequestMessage(sender?.username);
    return json(await notifier(admin)([addresseeId], 'friend_request', message));
  } catch (error) {
    log.error('could not read recipients', { error });
    report(error, { status: 500, request: req, userId: user.id });
    return json({ error: 'could not read recipients' }, 500);
  }
});
