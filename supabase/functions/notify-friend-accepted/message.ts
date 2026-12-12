import type { PushText } from '../_shared/notify.ts';

export function friendAcceptedMessage(
  accepterUsername: string | null | undefined,
): PushText & { type: 'friend_accepted' } {
  const who = accepterUsername ? `@${accepterUsername}` : 'Quelqu’un';
  return {
    title: 'Demande acceptée',
    body: `${who} fait maintenant partie de tes amis sur Watchline.`,
    type: 'friend_accepted',
  };
}
