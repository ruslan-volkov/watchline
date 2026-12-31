import { LANGUAGES } from '@watchline/i18n';

import { i18n } from '@/lib/i18n';

describe('the mobile messages of the phone screens, in both Languages', () => {
  afterEach(() => i18n.changeLanguage('fr'));

  it.each([
    [
      'media.earlierBody',
      { count: 1, season: 2, episode: 4 },
      '1 épisode avant S2E4 n’est pas vu. Que veux-tu marquer ?',
      '1 episode before S2E4 isn’t watched. What do you want to mark?',
    ],
    [
      'media.earlierBody',
      { count: 3, season: 2, episode: 4 },
      '3 épisodes avant S2E4 ne sont pas vus. Que veux-tu marquer ?',
      '3 episodes before S2E4 aren’t watched. What do you want to mark?',
    ],
    ['media.episodesMarked', { count: 4 }, '4 épisodes marqués vus', '4 episodes marked watched'],
    ['lists.section', { title: 'À rattraper', total: 3 }, 'À rattraper · 3', 'À rattraper · 3'],
    ['mark.next', { season: 1, episode: 2 }, 'Marquer S1E2 vu', 'Mark S1E2 watched'],
    ['ratingStars.rate', { rating: 3.5 }, 'Noter 3.5 sur 5', 'Rate 3.5 out of 5'],
    ['search.subtitle', { type: 'Série', year: '2020' }, 'Série · 2020', 'Série · 2020'],
    ['media.recommendedTo', { friends: 3 }, 'Recommandé à 3 amis', 'Recommended to 3 friends'],
    ['recommendationRow.nudged', { count: 1 }, 'Relancé 1 fois', 'Nudged once'],
    ['recommendationRow.nudged', { count: 2 }, 'Relancé 2 fois', 'Nudged 2 times'],
    [
      'recommendationRow.from',
      { name: '@marin', type: 'Film' },
      '↙ De @marin · Film',
      '↙ From @marin · Film',
    ],
    [
      'recommendationRow.to',
      { name: '@marin', type: 'Film' },
      '↗ À @marin · Film',
      '↗ To @marin · Film',
    ],
    ['friend.blockTitle', { name: 'marin' }, 'Bloquer marin ?', 'Block marin?'],
    ['recommendSheet.title', { title: 'Dark' }, 'Recommander Dark', 'Recommend Dark'],
    ['nudgeSheet.title', { title: 'Dark' }, 'Relancer pour Dark', 'Nudge about Dark'],
    [
      'nasForm.connected',
      { service: 'Radarr', version: '5.0.0' },
      'Connecté · Radarr 5.0.0',
      'Connected · Radarr 5.0.0',
    ],
    [
      'nasForm.invalidUrl',
      { port: 7878 },
      'Adresse invalide. Exemple : 192.168.1.20:7878',
      'Invalid address. Example: 192.168.1.20:7878',
    ],
    ['nas.clearTitle', { service: 'Sonarr' }, 'Supprimer Sonarr ?', 'Remove Sonarr?'],
    [
      'profile.privacy.analyticsHint',
      {},
      'Des événements d’usage pour améliorer l’app. Jamais ton e-mail, tes recherches ni tes notes. Désactivé, les rapports d’erreur partent encore, sans ton nom, mais certains rapports de plantage ne sont pas envoyés du tout.',
      'Usage events to improve the app. Never your email, your searches or your notes. When it’s off, error reports are still sent without your name, but some crash reports aren’t sent at all.',
    ],
    ['errorFallback.title', {}, 'Cet écran n’a pas pu s’afficher', 'This screen couldn’t be shown'],
    [
      'errorFallback.body',
      {},
      'Quelque chose s’est mal passé. Réessaie, ou reviens plus tard.',
      'Something went wrong. Try again, or come back later.',
    ],
  ] as const)('renders %s with %j', async (key, values, french, english) => {
    expect(i18n.t(key, values)).toBe(french);
    await i18n.changeLanguage('en');
    expect(i18n.t(key, values)).toBe(english);
  });
});

const textsIn = (messages: unknown): string[] =>
  typeof messages === 'string' ? [messages] : Object.values(messages ?? {}).flatMap(textsIn);

describe.each(LANGUAGES)('every message the app can show in %s', (language) => {
  it('never says the old name', () => {
    const texts = textsIn(i18n.getDataByLanguage(language));
    expect(texts).toContain('Ostensibly');
    expect(texts.filter((text) => /watchline/i.test(text))).toEqual([]);
  });
});
