import {
  createNotify,
  type PushMessage,
  type PushService,
  type PushStore,
} from '../_shared/notify';
import { friendAcceptedMessage } from './message';

/** Sends `message` to Alice's phone through notify() and returns what Expo receives. */
async function sentToAlice(message: ReturnType<typeof friendAcceptedMessage>) {
  const store: PushStore = {
    recipients: async () => [{ user_id: 'alice', token: 'alice-phone' }],
    forget: async (tokens) => tokens.length,
  };
  const received: PushMessage[] = [];
  const push: PushService = {
    async send(messages) {
      received.push(...messages);
      return messages.map(() => ({ status: 'ok' as const }));
    },
  };
  await createNotify({ store, push })(['alice'], 'friend_request', message);
  return received;
}

describe('friendAcceptedMessage', () => {
  it('names the accepter and is tagged friend_accepted', async () => {
    expect(await sentToAlice(friendAcceptedMessage('bob'))).toEqual([
      {
        to: 'alice-phone',
        sound: 'default',
        title: 'Demande acceptée',
        body: '@bob fait maintenant partie de tes amis sur Watchline.',
        data: { type: 'friend_accepted' },
      },
    ]);
  });

  it('falls back to « Quelqu’un » when the accepter has no username', async () => {
    const [sent] = await sentToAlice(friendAcceptedMessage(undefined));
    expect(sent.body).toBe('Quelqu’un fait maintenant partie de tes amis sur Watchline.');
  });
});
