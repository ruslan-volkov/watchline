import { createClient } from '@supabase/supabase-js';

import { requireCaller, supabaseCallers } from '../_shared/caller.ts';
import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { json } from '../_shared/http.ts';
import { createLog } from '../_shared/log.ts';
import { notifier } from '../_shared/push.ts';
import { friendAcceptedMessage } from './message.ts';

const log = createLog('notify-friend-accepted');
const report = errorReporter('notify-friend-accepted');

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');
const callerOf = supabaseCallers(SUPABASE_URL, requiredEnv('SUPABASE_ANON_KEY'));

Deno.serve(async (req: Request) => {
  const checked = await requireCaller(req, callerOf);
  if ('refusal' in checked) return checked.refusal;
  const user = checked.caller;

  let friendshipId: string | null = null;
  try {
    const body = await req.json();
    friendshipId = typeof body?.friendshipId === 'string' ? body.friendshipId : null;
  } catch (_e) {
    friendshipId = null;
  }
  if (!friendshipId) return json({ error: 'friendshipId required' }, 400);

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const { data: friendship, error: friendshipError } = await admin
    .from('friendships')
    .select('user_id')
    .eq('id', friendshipId)
    .eq('friend_id', user.id)
    .eq('status', 'accepted')
    .maybeSingle();
  if (friendshipError) {
    log.error('could not read the friendship', { error: friendshipError });
    report(friendshipError, {
      status: 500,
      request: req,
      userId: user.id,
      properties: { friendship_id: friendshipId },
    });
    return json({ error: 'internal error' }, 500);
  }
  if (!friendship) return json({ error: 'no accepted request' }, 403);

  const requesterId = friendship.user_id as string;

  // A missing username shouldn't cost the requester their Notification, so a failed read
  // is logged and the message goes out anyway.
  const { data: accepter, error: accepterError } = await admin
    .from('profiles')
    .select('username')
    .eq('id', user.id)
    .maybeSingle();
  if (accepterError) {
    log.error('could not read the accepter', { error: accepterError });
  }

  try {
    const message = friendAcceptedMessage(accepter?.username);
    return json(await notifier(admin)([requesterId], 'friend_request', message));
  } catch (error) {
    log.error('could not read recipients', { error });
    report(error, {
      status: 500,
      request: req,
      userId: user.id,
      properties: { friendship_id: friendshipId },
    });
    return json({ error: 'could not read recipients' }, 500);
  }
});
