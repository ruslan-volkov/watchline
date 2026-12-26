import { sentToAlice } from '../_shared/notifyTesting';
import { friendRequestMessage } from './message';

describe('friendRequestMessage', () => {
  it('names the sender and leads to the Friends screen', async () => {
    expect(await sentToAlice(friendRequestMessage('bob'), 'friend_request')).toEqual([
      {
        to: 'alice-phone',
        sound: 'default',
        title: 'Nouvelle demande d’ami',
        body: '@bob veut t’ajouter sur Ostensibly.',
        data: { type: 'friend_request' },
      },
    ]);
  });

  it('reaches a recipient who reads English in English', async () => {
    const [sent] = await sentToAlice(friendRequestMessage('bob'), 'friend_request', 'en');
    expect([sent.title, sent.body]).toEqual([
      'New friend request',
      '@bob wants to add you on Ostensibly.',
    ]);
  });

  it('falls back to « Quelqu’un » / "Someone" when the sender has no username', async () => {
    const [fr] = await sentToAlice(friendRequestMessage(null), 'friend_request');
    expect(fr.body).toBe('Quelqu’un veut t’ajouter sur Ostensibly.');
    const [en] = await sentToAlice(friendRequestMessage(null), 'friend_request', 'en');
    expect(en.body).toBe('Someone wants to add you on Ostensibly.');
  });
});
