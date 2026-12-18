import { inEachLanguage, who } from '../_shared/messages.ts';
import type { Localised } from '../_shared/notify.ts';

export function friendAcceptedMessage(accepterUsername: string | null | undefined): {
  text: Localised;
  type: 'friend_accepted';
} {
  return {
    text: inEachLanguage((copy) => ({
      title: copy.friendAccepted.title,
      body: copy.friendAccepted.body(who(copy, accepterUsername)),
    })),
    type: 'friend_accepted',
  };
}
