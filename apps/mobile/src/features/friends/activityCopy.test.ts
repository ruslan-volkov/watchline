import type { FriendProfile } from '@watchline/client';

import { i18n } from '@/lib/i18n';

import { activityCode, activityLine, emptyActivityCopy } from './activityCopy';

const profile = (activity_visible: boolean): FriendProfile => ({
  id: 'u1',
  username: 'Ruslan',
  avatar_url: null,
  activity_visible,
});

afterEach(() => i18n.changeLanguage('fr'));

describe('activityLine', () => {
  it.each([
    ['Severance', profile(true), 'Regarde Severance', 'Watching Severance'],
    ['Dark', null, 'Regarde Dark', 'Watching Dark'],
    [null, profile(false), 'Activité masquée', 'Activity hidden'],
    [null, profile(true), 'Rien en cours', 'Not watching anything'],
    [null, null, 'Rien en cours', 'Not watching anything'],
  ])('for %p and %p, reads %p', async (watching, friend, french, english) => {
    expect(activityLine(watching, friend)).toBe(french);
    await i18n.changeLanguage('en');
    expect(activityLine(watching, friend)).toBe(english);
  });
});

describe('activityCode', () => {
  it('codes the same three cases as the line', () => {
    expect(activityCode('Severance', profile(false))).toBe('watching');
    expect(activityCode(null, profile(false))).toBe('hidden');
    expect(activityCode(null, profile(true))).toBe('idle');
    expect(activityCode(null, null)).toBe('idle');
  });
});

describe('emptyActivityCopy', () => {
  it.each([
    [
      'a stranger',
      undefined,
      ['Pas encore ami', 'Ajoute Ruslan pour voir son activité.'],
      ['Not a friend yet', 'Add Ruslan to see their activity.'],
    ],
    [
      'a Friend Request sent',
      { relation: 'outgoing' as const, profile: profile(true) },
      ['Demande en attente', 'Son activité apparaîtra dès que la demande sera acceptée.'],
      ['Friend request pending', 'Their activity will show once the request is accepted.'],
    ],
    [
      'a Friend Request received',
      { relation: 'incoming' as const, profile: profile(true) },
      ['Demande en attente', 'Son activité apparaîtra dès que la demande sera acceptée.'],
      ['Friend request pending', 'Their activity will show once the request is accepted.'],
    ],
    [
      'a Friend with Hidden Activity',
      { relation: 'friend' as const, profile: profile(false) },
      ['Activité masquée', 'Ruslan ne partage pas son activité.'],
      ['Activity hidden', 'Ruslan doesn’t share their activity.'],
    ],
    [
      'a Friend with nothing yet',
      { relation: 'friend' as const, profile: profile(true) },
      ['Rien pour l’instant', 'Ruslan n’a encore rien ajouté à son suivi.'],
      ['Nothing yet', 'Ruslan hasn’t added anything yet.'],
    ],
  ])('explains %s, addressing them by name', async (_case, link, french, english) => {
    const copy = () => {
      const { title, message } = emptyActivityCopy(link, 'Ruslan');
      return [title, message];
    };
    expect(copy()).toEqual(french);
    await i18n.changeLanguage('en');
    expect(copy()).toEqual(english);
  });
});
