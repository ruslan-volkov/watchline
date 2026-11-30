// The Accepted Notification, as handed to notify(). Kept free of Deno APIs so Jest can
// test it.

import type { NotifyMessage } from '../_shared/notify.ts';

/**
 * Tells the requester who accepted their Friend Request. Sent with the kind
 * `friend_request` (same switch), but keeps `data.type: friend_accepted`.
 */
export function friendAcceptedMessage(accepterUsername: string | null | undefined): NotifyMessage {
  const who = accepterUsername ? `@${accepterUsername}` : 'Quelqu’un';
  return {
    title: 'Demande acceptée',
    body: `${who} fait maintenant partie de tes amis sur Watchline.`,
    type: 'friend_accepted',
  };
}
