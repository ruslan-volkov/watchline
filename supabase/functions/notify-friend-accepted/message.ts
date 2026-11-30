// The Accepted Notification, as handed to notify(). Kept free of Deno APIs so Jest can
// test it.

import type { PushText } from '../_shared/notify.ts';

/** Tells the requester who accepted their Friend Request. */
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
