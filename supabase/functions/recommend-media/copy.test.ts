import { sentToAlice } from '../_shared/notifyTesting';
import { nudgeCopy, recommendationCopy } from './copy';

const severance = { title: 'Severance', title_en: 'Severance' };
const bureau = { title: 'Le Bureau des légendes', title_en: 'The Bureau' };
const untranslated = { title: 'Sans traduction', title_en: null };

async function sent(message: Parameters<typeof sentToAlice>[0], language: 'fr' | 'en') {
  const [push] = await sentToAlice(message, 'recommendation', language);
  return [push.title, push.body];
}

describe('recommendationCopy', () => {
  it('names the sender and the title, and carries the message, in French', async () => {
    expect(await sent(recommendationCopy('julie', severance, 'Regarde ça'), 'fr')).toEqual([
      '@julie te recommande Severance',
      'Regarde ça',
    ]);
  });

  it('reaches a recipient who reads English in English, with the Friend’s message unchanged', async () => {
    expect(await sent(recommendationCopy('julie', bureau, 'Regarde ça'), 'en')).toEqual([
      '@julie recommends The Bureau',
      'Regarde ça',
    ]);
  });

  it('names the Media in the recipient’s Language', async () => {
    expect(await sent(recommendationCopy('julie', bureau, null), 'fr')).toEqual([
      '@julie te recommande Le Bureau des légendes',
      'Un titre à ajouter à ta liste ?',
    ]);
    expect(await sent(recommendationCopy('julie', bureau, null), 'en')).toEqual([
      '@julie recommends The Bureau',
      'Something to add to your list?',
    ]);
  });

  it('falls back to the French title when the Media has no English one', async () => {
    const [title] = await sent(recommendationCopy('julie', untranslated, null), 'en');
    expect(title).toBe('@julie recommends Sans traduction');
  });

  it('copes with a sender who has no username', async () => {
    expect((await sent(recommendationCopy(null, severance, null), 'fr'))[0]).toBe(
      'Quelqu’un te recommande Severance',
    );
    expect((await sent(recommendationCopy(null, severance, null), 'en'))[0]).toBe(
      'Someone recommends Severance',
    );
  });
});

describe('nudgeCopy', () => {
  it('names the sender and the title, and carries the message, in French', async () => {
    expect(await sent(nudgeCopy('julie', bureau, 'Alors ?'), 'fr')).toEqual([
      '@julie te relance pour Le Bureau des légendes',
      'Alors ?',
    ]);
  });

  it('reaches a recipient who reads English in English, with the Friend’s message unchanged', async () => {
    expect(await sent(nudgeCopy('julie', bureau, 'Alors ?'), 'en')).toEqual([
      '@julie nudged you about The Bureau',
      'Alors ?',
    ]);
  });

  it('still has a body without a message', async () => {
    expect(await sent(nudgeCopy('julie', bureau, null), 'fr')).toEqual([
      '@julie te relance pour Le Bureau des légendes',
      'Tu y as jeté un œil ?',
    ]);
    expect(await sent(nudgeCopy('julie', bureau, null), 'en')).toEqual([
      '@julie nudged you about The Bureau',
      'Did you take a look?',
    ]);
  });
});
