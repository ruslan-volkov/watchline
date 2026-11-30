// The Friend Request Notification, as handed to notify(). Kept free of Deno APIs so
// Jest can test it.

import type { NotifyMessage } from '../_shared/notify.ts';

/** Tells the addressee who sent the Friend Request; `data.type` is the kind, `friend_request`. */
export function friendRequestMessage(senderUsername: string | null | undefined): NotifyMessage {
  const who = senderUsername ? `@${senderUsername}` : 'Quelqu’un';
  return { title: 'Nouvelle demande d’ami', body: `${who} veut t’ajouter sur Watchline.` };
}
