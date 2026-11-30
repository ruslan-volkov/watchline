import {
  createNotify,
  type PushMessage,
  type PushService,
  type PushStore,
} from '../_shared/notify';
import { friendRequestMessage } from './message';

/** Sends `message` to Alice's phone through notify() and returns what Expo receives. */
async function sentToAlice(message: ReturnType<typeof friendRequestMessage>) {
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

describe('friendRequestMessage', () => {
  it('names the sender and leads to the Friends screen', async () => {
    expect(await sentToAlice(friendRequestMessage('bob'))).toEqual([
      {
        to: 'alice-phone',
        sound: 'default',
        title: 'Nouvelle demande d’ami',
        body: '@bob veut t’ajouter sur Watchline.',
        data: { type: 'friend_request' },
      },
    ]);
  });

  it('falls back to « Quelqu’un » when the sender has no username', async () => {
    const [sent] = await sentToAlice(friendRequestMessage(null));
    expect(sent.body).toBe('Quelqu’un veut t’ajouter sur Watchline.');
  });
});
