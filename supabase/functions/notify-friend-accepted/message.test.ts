import { sentToAlice } from '../_shared/notifyTesting';
import { friendAcceptedMessage } from './message';

describe('friendAcceptedMessage', () => {
  it('names the accepter and is tagged friend_accepted', async () => {
    expect(await sentToAlice(friendAcceptedMessage('bob'), 'friend_request')).toEqual([
      {
        to: 'alice-phone',
        sound: 'default',
        title: 'Demande d’ami acceptée',
        body: '@bob fait maintenant partie de tes amis sur Ostensibly.',
        data: { type: 'friend_accepted' },
      },
    ]);
  });

  it('reaches a recipient who reads English in English', async () => {
    expect(await sentToAlice(friendAcceptedMessage('bob'), 'friend_request', 'en')).toEqual([
      {
        to: 'alice-phone',
        sound: 'default',
        title: 'Friend request accepted',
        body: '@bob is now your friend on Ostensibly.',
        data: { type: 'friend_accepted' },
      },
    ]);
  });

  it('falls back to « Quelqu’un » / "Someone" when the accepter has no username', async () => {
    const [fr] = await sentToAlice(friendAcceptedMessage(undefined), 'friend_request');
    expect(fr.body).toBe('Quelqu’un fait maintenant partie de tes amis sur Ostensibly.');
    const [en] = await sentToAlice(friendAcceptedMessage(undefined), 'friend_request', 'en');
    expect(en.body).toBe('Someone is now your friend on Ostensibly.');
  });
});
