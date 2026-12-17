import { inEachLanguage, who } from '../_shared/messages.ts';
import type { Localised } from '../_shared/notify.ts';

export function friendRequestMessage(senderUsername: string | null | undefined): {
  text: Localised;
} {
  return {
    text: inEachLanguage((copy) => ({
      title: copy.friendRequest.title,
      body: copy.friendRequest.body(who(copy, senderUsername)),
    })),
  };
}
