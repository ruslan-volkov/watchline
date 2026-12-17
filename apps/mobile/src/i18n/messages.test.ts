import { i18n } from '@/lib/i18n';

describe('the mobile messages of the tracking screens, in both Languages', () => {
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
  ] as const)('renders %s with %j', async (key, values, french, english) => {
    expect(i18n.t(key, values)).toBe(french);
    await i18n.changeLanguage('en');
    expect(i18n.t(key, values)).toBe(english);
  });
});
