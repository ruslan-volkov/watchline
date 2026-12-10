import { CatalogueError } from './catalogue';
import { tmdbCatalogue } from './tmdbCatalogue';

const series = { mediaType: 'tv', tmdbId: 1 } as const;

/** TMDB answering `body` to every request, keeping the URLs it was asked. */
function answering(body: unknown, status = 200) {
  const urls: URL[] = [];
  const fetch = (async (url: string) => {
    urls.push(new URL(url));
    return { ok: status === 200, status, json: async () => body } as Response;
  }) as typeof globalThis.fetch;
  return { catalogue: tmdbCatalogue({ token: 't', fetch }), urls };
}

const translation = (iso_639_1: string, iso_3166_1: string, data: Record<string, string>) => ({
  iso_639_1,
  iso_3166_1,
  data,
});

describe('Media details from TMDB', () => {
  it('asks once, in the Language asked for, with the translations appended', async () => {
    const tmdb = answering({ name: 'Show' });
    await tmdb.catalogue.details(series, 'en');
    expect(tmdb.urls.map(String)).toEqual([
      'https://api.themoviedb.org/3/tv/1?language=en-US&append_to_response=translations',
    ]);
  });

  it('takes the other Language’s texts from the translations, in its own locale first', async () => {
    const tmdb = answering({
      name: 'Show',
      original_name: 'Show',
      overview: '',
      translations: {
        translations: [
          translation('fr', 'CA', { name: 'Le Show (Québec)', overview: 'Au Québec.' }),
          translation('fr', 'FR', { name: 'Le Show', overview: 'Une histoire.' }),
          translation('en', 'US', { name: 'Show', overview: '' }),
        ],
      },
    });
    const details = await tmdb.catalogue.details(series, 'en');
    expect(details).toMatchObject({
      title: { fr: 'Le Show', en: 'Show' },
      overview: { fr: 'Une histoire.', en: null },
    });
  });

  it('takes another locale of the Language when TMDB has none in ours', async () => {
    const tmdb = answering({
      title: 'Le Film',
      translations: { translations: [translation('en', 'GB', { title: 'The Film' })] },
    });
    const details = await tmdb.catalogue.details({ mediaType: 'movie', tmdbId: 2 }, 'fr');
    expect(details.title).toEqual({ fr: 'Le Film', en: 'The Film' });
  });

  it('knows nothing in the other Language when TMDB sends no translations', async () => {
    const tmdb = answering({ title: 'Le Film', original_title: 'Film', overview: 'Histoire.' });
    const details = await tmdb.catalogue.details({ mediaType: 'movie', tmdbId: 2 }, 'fr');
    expect(details).toMatchObject({
      title: { fr: 'Le Film', en: null },
      originalTitle: 'Film',
      overview: { fr: 'Histoire.', en: null },
      run: null,
      seasons: [],
      lastEpisode: null,
      nextEpisode: null,
    });
  });

  it('lists a Series’ Seasons named in the Language asked for, with their Episode counts', async () => {
    const tmdb = answering({
      name: 'Show',
      status: 'Returning Series',
      seasons: [
        { season_number: 0, name: 'Specials', episode_count: 3 },
        { season_number: 1, name: 'Season 1', episode_count: 8 },
        { season_number: 2, name: '', episode_count: 0 },
      ],
    });
    const details = await tmdb.catalogue.details(series, 'en');
    expect(details.run).toBe('running');
    expect(details.seasons).toEqual([
      { seasonNumber: 0, name: { fr: null, en: 'Specials' }, isSpecial: true, episodeCount: 3 },
      { seasonNumber: 1, name: { fr: null, en: 'Season 1' }, isSpecial: false, episodeCount: 8 },
      { seasonNumber: 2, name: { fr: null, en: null }, isSpecial: false, episodeCount: 0 },
    ]);
  });

  it('gives a Series’ last and next Episodes, named in the Language asked for', async () => {
    const tmdb = answering({
      name: 'Show',
      last_episode_to_air: {
        season_number: 2,
        episode_number: 4,
        name: 'Brume',
        air_date: '2026-11-25',
      },
      next_episode_to_air: {
        season_number: 2,
        episode_number: 5,
        name: '',
        air_date: '2026-12-02',
      },
    });
    const details = await tmdb.catalogue.details(series, 'fr');
    expect(details.lastEpisode).toEqual({
      seasonNumber: 2,
      episodeNumber: 4,
      title: { fr: 'Brume', en: null },
      airDate: '2026-11-25',
    });
    expect(details.nextEpisode).toEqual({
      seasonNumber: 2,
      episodeNumber: 5,
      title: { fr: null, en: null },
      airDate: '2026-12-02',
    });
  });

  /** TMDB answering each path from `bodies`, and 404 to any other, keeping the URLs asked. */
  function routing(bodies: Record<string, unknown>) {
    const urls: URL[] = [];
    const fetch = (async (url: string) => {
      const asked = new URL(url);
      urls.push(asked);
      const body = bodies[asked.pathname.replace(/^\/3/, '')];
      return {
        ok: body !== undefined,
        status: body ? 200 : 404,
        json: async () => body,
      } as Response;
    }) as typeof globalThis.fetch;
    return { catalogue: tmdbCatalogue({ token: 't', fetch }), urls };
  }

  const special = (air_date: string) => ({
    season_number: 0,
    episode_number: 1,
    name: 'Bonus',
    air_date,
  });

  it('gives the last aired numbered Episode when TMDB’s last is a Special', async () => {
    const tmdb = routing({
      '/tv/1': {
        name: 'Show',
        seasons: [
          { season_number: 0, episode_count: 1, air_date: '2026-12-01' },
          { season_number: 1, episode_count: 2, air_date: '2025-01-01' },
          { season_number: 2, episode_count: 3, air_date: '2026-11-01' },
          { season_number: 3, episode_count: 1, air_date: '2027-03-01' },
        ],
        last_episode_to_air: special('2026-12-01'),
        next_episode_to_air: null,
      },
      '/tv/1/season/2': {
        episodes: [
          { episode_number: 1, name: 'Un', air_date: '2026-11-01' },
          { episode_number: 2, name: 'Deux', air_date: '2026-11-08' },
          { episode_number: 3, name: 'Trois', air_date: '2026-12-15' },
        ],
      },
    });
    const details = await tmdb.catalogue.details(series, 'fr');
    expect(details.lastEpisode).toEqual({
      seasonNumber: 2,
      episodeNumber: 2,
      title: { fr: 'Deux', en: null },
      airDate: '2026-11-08',
    });
    expect(tmdb.urls.map((url) => [url.pathname, url.searchParams.get('language')])).toEqual([
      ['/3/tv/1', 'fr-FR'],
      ['/3/tv/1/season/2', 'fr-FR'],
    ]);
  });

  it('gives the next numbered Episode when TMDB’s next is a Special', async () => {
    const tmdb = routing({
      '/tv/1': {
        name: 'Show',
        seasons: [
          { season_number: 0, episode_count: 1, air_date: '2026-12-20' },
          { season_number: 1, episode_count: 2, air_date: '2026-11-01' },
          { season_number: 2, episode_count: 2, air_date: '2027-01-10' },
        ],
        last_episode_to_air: { season_number: 1, episode_number: 2, air_date: '2026-11-08' },
        next_episode_to_air: special('2026-12-20'),
      },
      '/tv/1/season/2': {
        episodes: [
          { episode_number: 1, name: 'Retour', air_date: '2027-01-10' },
          { episode_number: 2, name: '', air_date: '2027-01-17' },
        ],
      },
    });
    const details = await tmdb.catalogue.details(series, 'fr');
    expect(details.nextEpisode).toEqual({
      seasonNumber: 2,
      episodeNumber: 1,
      title: { fr: 'Retour', en: null },
      airDate: '2027-01-10',
    });
  });

  it('gives no next Episode when only a Special is coming', async () => {
    const tmdb = routing({
      '/tv/1': {
        name: 'Show',
        seasons: [
          { season_number: 0, episode_count: 1, air_date: '2026-12-20' },
          { season_number: 1, episode_count: 2, air_date: '2026-11-01' },
        ],
        last_episode_to_air: { season_number: 1, episode_number: 2, air_date: '2026-11-08' },
        next_episode_to_air: special('2026-12-20'),
      },
    });
    const details = await tmdb.catalogue.details(series, 'fr');
    expect(details.nextEpisode).toBeNull();
    expect(tmdb.urls).toHaveLength(1);
  });

  it('gives no last Episode when only a Special has aired', async () => {
    const tmdb = routing({
      '/tv/1': {
        name: 'Show',
        seasons: [
          { season_number: 0, episode_count: 1, air_date: '2026-11-01' },
          { season_number: 1, episode_count: 8, air_date: '2027-01-01' },
        ],
        last_episode_to_air: special('2026-11-01'),
        next_episode_to_air: null,
      },
    });
    const details = await tmdb.catalogue.details(series, 'fr');
    expect(details.lastEpisode).toBeNull();
    expect(tmdb.urls).toHaveLength(1);
  });

  it('raises "not found" for a Media TMDB does not know', async () => {
    const failure = answering({}, 404).catalogue.details(series, 'fr');
    await expect(failure).rejects.toBeInstanceOf(CatalogueError);
    await expect(failure).rejects.toMatchObject({ kind: 'not_found' });
  });
});
