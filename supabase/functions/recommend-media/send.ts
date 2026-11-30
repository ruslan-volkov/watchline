// Sending a Recommendation or a Nudge through the shared sender. Kept free of Deno APIs
// so Jest can test it.

import type { Notify, PushText } from '../_shared/notify.ts';

/**
 * Best effort: the rows are already written, so a failure is logged and the sender's
 * response stays the same. The Recommendation switch is checked by notify().
 */
export async function sendRecommendation(
  notify: Notify,
  recipientIds: string[],
  copy: PushText,
): Promise<void> {
  try {
    await notify(recipientIds, 'recommendation', copy);
  } catch (error) {
    console.error('recommend-media: could not send the Notification', error);
  }
}

/**
 * A Nudge goes to the recipient unless they marked the Recommendation Not for Me. The
 * caller answers the same either way, so the sender can't tell the two apart.
 */
export async function sendNudge(
  notify: Notify,
  rec: { recipient_id: string; inbox: { dismissed_at: string | null } | null },
  copy: PushText,
): Promise<void> {
  if (rec.inbox?.dismissed_at) return;
  await sendRecommendation(notify, [rec.recipient_id], copy);
}
