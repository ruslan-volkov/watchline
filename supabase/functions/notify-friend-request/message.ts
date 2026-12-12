import type { PushText } from '../_shared/notify.ts';

export function friendRequestMessage(senderUsername: string | null | undefined): PushText {
  const who = senderUsername ? `@${senderUsername}` : 'Quelqu’un';
  return { title: 'Nouvelle demande d’ami', body: `${who} veut t’ajouter sur Watchline.` };
}
