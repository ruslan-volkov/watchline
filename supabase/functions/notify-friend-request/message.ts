// The Friend Request Notification, as handed to notify(). Kept free of Deno APIs so
// Jest can test it.

import type { PushText } from '../_shared/notify.ts';

/** Tells the addressee who sent the Friend Request. */
export function friendRequestMessage(senderUsername: string | null | undefined): PushText {
  const who = senderUsername ? `@${senderUsername}` : 'Quelqu’un';
  return { title: 'Nouvelle demande d’ami', body: `${who} veut t’ajouter sur Watchline.` };
}
