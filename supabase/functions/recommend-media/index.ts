import { createClient } from 'npm:@supabase/supabase-js@2';

import { requiredEnv } from '../_shared/env.ts';
import { errorReporter } from '../_shared/errorReport.ts';
import { notifier } from '../_shared/push.ts';
import { acceptedFriendIds } from './friends.ts';
import { nudgeCopy, recommendationCopy } from './copy.ts';
import { cleanMessage, nudgeBlock } from './rules.ts';
import { sendNudge, sendRecommendation } from './send.ts';
import { json, senderOf } from './sender.ts';

const report = errorReporter('recommend-media');

const SUPABASE_URL = requiredEnv('SUPABASE_URL');
const SUPABASE_ANON_KEY = requiredEnv('SUPABASE_ANON_KEY');
const SUPABASE_SERVICE_ROLE_KEY = requiredEnv('SUPABASE_SERVICE_ROLE_KEY');

Deno.serve(async (req: Request) => {
  const checked = await senderOf(req, async (authorization) => {
    const caller = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authorization } },
    });
    const { data, error } = await caller.auth.getUser();
    return error ? null : data.user;
  });
  if ('refusal' in checked) return checked.refusal;
  const user = checked.sender;

  const body = await req.json().catch(() => null);
  const message = cleanMessage(body?.message);

  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  const friends = await acceptedFriendIds(admin, user.id);
  const { data: sender, error: senderError } = await admin
    .from('profiles')
    .select('username')
    .eq('id', user.id)
    .maybeSingle();
  if (senderError) console.error('recommend-media: could not read the sender', senderError);
  const username = (sender?.username as string | null) ?? null;

  if (typeof body?.recommendationId === 'string') {
    const { data: rec } = await admin
      .from('recommendations')
      .select(
        'id, recipient_id, last_nudged_at, nudge_count, media(title, title_en), inbox:recommendation_inbox(dismissed_at)',
      )
      .eq('id', body.recommendationId)
      .eq('sender_id', user.id)
      .maybeSingle();
    if (!rec || !friends.has(rec.recipient_id)) return json({ error: 'not found' }, 404);

    const blocked = nudgeBlock(rec, Date.now());
    if (blocked) return json({ error: blocked }, 429);

    // Guarded on the count just read, so two simultaneous calls can't both pass the
    // check above and push twice.
    const { data: claimed } = await admin
      .from('recommendations')
      .update({
        last_nudged_at: new Date().toISOString(),
        nudge_count: rec.nudge_count + 1,
        ...(message ? { message } : {}),
      })
      .eq('id', rec.id)
      .eq('nudge_count', rec.nudge_count)
      .select('id');
    if (!claimed || claimed.length === 0) return json({ error: 'cooldown' }, 429);

    const { error: inboxError } = await admin
      .from('recommendation_inbox')
      .update({ seen_at: null })
      .eq('recommendation_id', rec.id);
    if (inboxError) {
      console.error('recommend-media: could not mark the Nudge unseen', inboxError);
    }

    const inbox = rec.inbox as unknown as { dismissed_at: string | null } | null;
    const media = rec.media as unknown as { title: string; title_en: string | null };
    await sendNudge(
      notifier(admin),
      { recipient_id: rec.recipient_id, inbox },
      nudgeCopy(username, media, message),
    );
    return json({ ok: true });
  }

  const mediaId = typeof body?.mediaId === 'string' ? body.mediaId : null;
  const recipientIds: unknown[] = Array.isArray(body?.recipientIds) ? body.recipientIds : [];
  const targets = [...new Set(recipientIds)].filter(
    (id): id is string => typeof id === 'string' && friends.has(id),
  );
  if (!mediaId || targets.length === 0) return json({ error: 'friends required' }, 403);

  const { data: media } = await admin
    .from('media')
    .select('title, title_en')
    .eq('id', mediaId)
    .maybeSingle();
  if (!media) return json({ error: 'not found' }, 404);

  const { data: created, error } = await admin
    .from('recommendations')
    .upsert(
      targets.map((recipient_id) => ({
        sender_id: user.id,
        recipient_id,
        media_id: mediaId,
        message,
      })),
      { onConflict: 'sender_id,recipient_id,media_id', ignoreDuplicates: true },
    )
    .select('recipient_id');
  if (error) {
    report(error, {
      status: 500,
      request: req,
      userId: user.id,
      properties: { media_id: mediaId, recipients: targets.length },
    });
    return json({ error: error.message }, 500);
  }

  const newRecipients = (created ?? []).map((r) => r.recipient_id as string);
  if (newRecipients.length > 0) {
    await sendRecommendation(
      notifier(admin),
      newRecipients,
      recommendationCopy(username, media, message),
    );
  }
  return json({ ok: true });
});
