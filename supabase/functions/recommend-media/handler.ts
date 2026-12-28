import type { SupabaseClient } from '@supabase/supabase-js';

import type { CallerOf } from '../_shared/caller.ts';
import type { ReportError } from '../_shared/errorReport.ts';
import { json } from '../_shared/http.ts';
import { createLog } from '../_shared/log.ts';
import type { Notify } from '../_shared/notify.ts';
import { isUuid } from '../_shared/uuid.ts';
import { nudgeCopy, recommendationCopy } from './copy.ts';
import { acceptedFriendIds } from './friends.ts';
import { cleanMessage, nudgeBlock } from './rules.ts';
import { sendNudge, sendRecommendation } from './send.ts';
import { senderOf } from './sender.ts';

export interface RecommendMediaDeps {
  callerOf: CallerOf;
  admin: SupabaseClient;
  notify: Notify;
  report: ReportError;
  now: () => Date;
}

type Step = 'read the friends' | 'read the Recommendation' | 'claim the Nudge' | 'read the media';

const log = createLog('recommend-media');

function codeOf(error: unknown): string {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && code ? code : 'no code';
}

export async function handleRecommendMedia(
  req: Request,
  { callerOf, admin, notify, report, now }: RecommendMediaDeps,
): Promise<Response> {
  const checked = await senderOf(req, callerOf);
  if ('refusal' in checked) return checked.refusal;
  const user = checked.sender;

  const body = await req.json().catch(() => null);
  const message = cleanMessage(body?.message);

  const failed = (what: Step, error: unknown): Response => {
    const failure = new Error(`could not ${what} (${codeOf(error)})`);
    log.error(`could not ${what}`, { error });
    report(failure, { status: 500, request: req, userId: user.id });
    return json({ error: 'internal error' }, 500);
  };

  let friends: Set<string>;
  try {
    friends = await acceptedFriendIds(admin, user.id);
  } catch (error) {
    return failed('read the friends', error);
  }
  const { data: sender, error: senderError } = await admin
    .from('profiles')
    .select('username')
    .eq('id', user.id)
    .maybeSingle();
  if (senderError) log.error('could not read the sender', { error: senderError });
  const username = (sender?.username as string | null) ?? null;

  if (typeof body?.recommendationId === 'string') {
    if (!isUuid(body.recommendationId)) return json({ error: 'not found' }, 404);
    const { data: rec, error: recError } = await admin
      .from('recommendations')
      .select(
        'id, recipient_id, last_nudged_at, nudge_count, media(title, title_en), inbox:recommendation_inbox(dismissed_at)',
      )
      .eq('id', body.recommendationId)
      .eq('sender_id', user.id)
      .maybeSingle();
    if (recError) return failed('read the Recommendation', recError);
    if (!rec || !friends.has(rec.recipient_id)) return json({ error: 'not found' }, 404);

    const nudgedAt = now();
    const blocked = nudgeBlock(rec, nudgedAt.getTime());
    if (blocked) return json({ error: blocked }, 429);

    const { data: claimed, error: claimError } = await admin
      .from('recommendations')
      .update({
        last_nudged_at: nudgedAt.toISOString(),
        nudge_count: rec.nudge_count + 1,
        ...(message ? { message } : {}),
      })
      .eq('id', rec.id)
      .eq('nudge_count', rec.nudge_count)
      .select('id');
    if (claimError) return failed('claim the Nudge', claimError);
    if (!claimed || claimed.length === 0) return json({ error: 'cooldown' }, 429);

    const { error: inboxError } = await admin
      .from('recommendation_inbox')
      .update({ seen_at: null })
      .eq('recommendation_id', rec.id);
    if (inboxError) {
      log.error('could not mark the Nudge unseen', { error: inboxError });
    }

    const inbox = rec.inbox as unknown as { dismissed_at: string | null } | null;
    const media = rec.media as unknown as { title: string; title_en: string | null };
    await sendNudge(
      notify,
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

  if (!isUuid(mediaId)) return json({ error: 'not found' }, 404);

  const { data: media, error: mediaError } = await admin
    .from('media')
    .select('title, title_en')
    .eq('id', mediaId)
    .maybeSingle();
  if (mediaError) return failed('read the media', mediaError);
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
    await sendRecommendation(notify, newRecipients, recommendationCopy(username, media, message));
  }
  return json({ ok: true });
}
