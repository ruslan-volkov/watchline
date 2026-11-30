import { sentToAlice } from '../_shared/notifyTesting';
import { friendRequestMessage } from './message';

describe('friendRequestMessage', () => {
  it('names the sender and leads to the Friends screen', async () => {
    expect(await sentToAlice(friendRequestMessage('bob'), 'friend_request')).toEqual([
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
    const [sent] = await sentToAlice(friendRequestMessage(null), 'friend_request');
    expect(sent.body).toBe('Quelqu’un veut t’ajouter sur Watchline.');
  });
});
