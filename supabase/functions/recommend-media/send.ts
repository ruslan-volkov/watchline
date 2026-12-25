import { createLog } from '../_shared/log.ts';
import type { Localised, Notify } from '../_shared/notify.ts';

const log = createLog('recommend-media');

export async function sendRecommendation(
  notify: Notify,
  recipientIds: string[],
  copy: { text: Localised },
): Promise<void> {
  try {
    await notify(recipientIds, 'recommendation', copy);
  } catch (error) {
    log.error('could not send the Notification', { error });
  }
}

export async function sendNudge(
  notify: Notify,
  rec: { recipient_id: string; inbox: { dismissed_at: string | null } | null },
  copy: { text: Localised },
): Promise<void> {
  if (rec.inbox?.dismissed_at) return;
  await sendRecommendation(notify, [rec.recipient_id], copy);
}
