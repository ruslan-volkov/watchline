import { createMockMediaProvider, type MockEntry, showStatusOn } from './mock';

const MAREE_HAUTE = 200001;

describe('the mock Catalogue, built at a fixed today', () => {
  it('dates the Episodes from that today and splits aired from upcoming on it', async () => {
    // Season 2 of Marée haute airs weekly from six days before today.
    const catalogue = createMockMediaProvider({ language: 'fr', today: '2026-03-10' });

    const status = await catalogue.getShowStatus(MAREE_HAUTE);

    expect(status?.lastEpisodeToAir).toMatchObject({
      seasonNumber: 2,
      episodeNumber: 1,
      airDate: '2026-03-04',
    });
    expect(status?.lastAirDate).toBe('2026-03-04');
    expect(status?.nextEpisodeToAir).toMatchObject({
      seasonNumber: 2,
      episodeNumber: 2,
      airDate: '2026-03-11',
    });
  });

  it('dates a Movie’s release from that today, across a month end', async () => {
    // Nord magnétique was released 40 days before today.
    const catalogue = createMockMediaProvider({ language: 'fr', today: '2026-03-10' });

    const [movie] = await catalogue.search('Nord magnétique');

    expect(movie.releaseDate).toBe('2026-01-29');
  });
});

describe('the mock Catalogue in a Language', () => {
  const WITH_SPECIALS = 200006;
  const PAPIER_MACHE = 100006;

  const MAREE_HAUTE_SERIES = 200001;

  const textsOf = async (language: 'fr' | 'en') => {
    const catalogue = createMockMediaProvider({ language, today: '2026-03-10' });
    const details = await catalogue.getDetails(MAREE_HAUTE_SERIES, 'tv');
    const named = await catalogue.getShowStatus(MAREE_HAUTE_SERIES);
    const unnamed = await catalogue.getShowStatus(WITH_SPECIALS);
    return {
      title: details?.title,
      nextEpisode: named?.nextEpisodeToAir?.title,
      unnamedEpisode: unnamed?.lastEpisodeToAir?.title,
    };
  };

  it('answers in French from the fixtures’ French texts', async () => {
    expect(await textsOf('fr')).toEqual({
      title: 'Marée haute',
      nextEpisode: 'Brume',
      unnamedEpisode: 'Épisode 6',
    });
  });

  it('answers in English from the fixtures’ English texts, with English generic names', async () => {
    expect(await textsOf('en')).toEqual({
      title: 'High Tide',
      nextEpisode: 'Fog',
      unnamedEpisode: 'Episode 6',
    });
  });

  it('searches the titles of its Language', async () => {
    const catalogue = createMockMediaProvider({ language: 'en' });

    expect((await catalogue.search('high tide')).map((m) => m.title)).toEqual(['High Tide']);
    expect(await catalogue.search('marée')).toEqual([]);
  });

  it('falls back to the French overview where the English one is missing', async () => {
    const details = await createMockMediaProvider({ language: 'en' }).getDetails(
      PAPIER_MACHE,
      'movie',
    );

    expect(details).toMatchObject({
      title: 'Papier-Mâché',
      overview: 'Le portrait d’une artiste au bord de la rupture.',
    });
  });
});

describe('showStatusOn', () => {
  const series = (airDates: (string | null)[]): MockEntry => ({
    tmdbId: 1,
    mediaType: 'tv',
    title: 'Series',
    posterPath: null,
    releaseDate: null,
    overview: '',
    seasons: [
      {
        seasonNumber: 1,
        name: 'Season 1',
        episodes: airDates.map((airDate, i) => ({
          seasonNumber: 1,
          episodeNumber: i + 1,
          title: `Episode ${i + 1}`,
          airDate,
        })),
      },
    ],
  });

  it('counts an Episode airing today as aired, not as the next one', () => {
    const status = showStatusOn(series(['2026-03-03', '2026-03-10', '2026-03-17']), '2026-03-10');

    expect(status.lastEpisodeToAir?.episodeNumber).toBe(2);
    expect(status.lastAirDate).toBe('2026-03-10');
    expect(status.nextEpisodeToAir?.episodeNumber).toBe(3);
  });

  it('leaves out Episodes with no Air Date', () => {
    const status = showStatusOn(series(['2026-03-03', null]), '2026-03-10');

    expect(status.lastEpisodeToAir?.episodeNumber).toBe(1);
    expect(status.nextEpisodeToAir).toBeNull();
  });
});

describe('the mock Catalogue’s Similar Media', () => {
  it('lists the other fixtures of the same type, in the Language asked for', async () => {
    const catalogue = createMockMediaProvider({ language: 'en', today: '2026-03-10' });

    const similar = await catalogue.similar(100002, 'movie');

    expect(similar.map((m) => m.title)).toEqual([
      'Echoes of Silence',
      'The Last Line',
      'Winter Garden',
      'Magnetic North',
      'Papier-Mâché',
      'Untitled Project',
    ]);
  });

  it('has none for a Media it does not know', async () => {
    const catalogue = createMockMediaProvider({ language: 'fr', today: '2026-03-10' });

    expect(await catalogue.similar(999999999, 'movie')).toEqual([]);
  });
});
