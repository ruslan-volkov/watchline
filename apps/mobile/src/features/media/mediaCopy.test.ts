import { i18n } from '@/lib/i18n';

import { mediaMetaText } from './mediaCopy';

describe('the meta line under a title on Media details', () => {
  afterEach(() => i18n.changeLanguage('fr'));

  it.each([
    [{ runtimeMinutes: 90 }, 'Film · 2024 · 1h 30', 'Movie · 2024 · 1h 30m'],
    [{ runtimeMinutes: 120 }, 'Film · 2024 · 2h', 'Movie · 2024 · 2h'],
    [{ runtimeMinutes: 45 }, 'Film · 2024 · 45 min', 'Movie · 2024 · 45 min'],
    [{ runtimeMinutes: null }, 'Film · 2024', 'Movie · 2024'],
  ])('gives a Movie its type, year and runtime: %j', async (details, french, english) => {
    const movie = { mediaType: 'movie' as const, releaseDate: '2024-05-01', seasonCount: 0 };

    expect(mediaMetaText({ ...movie, ...details })).toBe(french);
    await i18n.changeLanguage('en');
    expect(mediaMetaText({ ...movie, ...details })).toBe(english);
  });

  it.each([
    [1, 'Série · 2020 · 1 saison', 'Series · 2020 · 1 season'],
    [3, 'Série · 2020 · 3 saisons', 'Series · 2020 · 3 seasons'],
    [0, 'Série · 2020', 'Series · 2020'],
  ])(
    'gives a Series its count of %i Seasons, and no runtime',
    async (seasonCount, french, english) => {
      const series = {
        mediaType: 'tv' as const,
        releaseDate: '2020-01-10',
        runtimeMinutes: 50,
        seasonCount,
      };

      expect(mediaMetaText(series)).toBe(french);
      await i18n.changeLanguage('en');
      expect(mediaMetaText(series)).toBe(english);
    },
  );

  it('leaves out the year when there is no Release Date', () => {
    expect(
      mediaMetaText({ mediaType: 'movie', releaseDate: null, runtimeMinutes: 45, seasonCount: 0 }),
    ).toBe('Film · 45 min');
  });
});
