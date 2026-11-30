import { sentToAlice } from '../_shared/notifyTesting';
import { friendAcceptedMessage } from './message';

describe('friendAcceptedMessage', () => {
  it('names the accepter and is tagged friend_accepted', async () => {
    expect(await sentToAlice(friendAcceptedMessage('bob'), 'friend_request')).toEqual([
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
    const [sent] = await sentToAlice(friendAcceptedMessage(undefined), 'friend_request');
    expect(sent.body).toBe('Quelqu’un fait maintenant partie de tes amis sur Watchline.');
  });
});
