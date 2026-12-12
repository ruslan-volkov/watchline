import type { Notify, PushText } from '../_shared/notify.ts';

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

export async function sendNudge(
  notify: Notify,
  rec: { recipient_id: string; inbox: { dismissed_at: string | null } | null },
  copy: PushText,
): Promise<void> {
  if (rec.inbox?.dismissed_at) return;
  await sendRecommendation(notify, [rec.recipient_id], copy);
}
