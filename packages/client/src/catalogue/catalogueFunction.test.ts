import { QueryClient } from '@tanstack/react-query';

import { answerWith, replyWith } from '../fakeSupabase';
import { mediaDetailsQuery } from '../media/mediaDetails';
import { createCatalogueFunctionProvider } from './catalogueFunction';

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

const project = {
  supabaseUrl: 'https://project.supabase.co',
  anonKey: 'anon-key',
  analyticsConsent: () => true,
};
const inEnglish = createCatalogueFunctionProvider({ ...project, language: 'en' });
const inFrench = createCatalogueFunctionProvider({ ...project, language: 'fr' });

const comet = {
  tmdbId: 100002,
  mediaType: 'movie',
  title: 'Comet',
  posterPath: null,
  backdropPath: null,
  releaseDate: '2026-12-02',
  overview: 'Two astronomers track an object that shouldn’t exist.',
};

const highTide = {
  tmdbId: 200001,
  mediaType: 'tv',
  title: 'Marée haute',
  posterPath: 'https://image.tmdb.org/t/p/w500/tide.jpg',
  backdropPath: null,
  releaseDate: '2026-05-15',
  overview: 'Une brigade côtière face à une série de disparitions.',
  status: 'Returning Series',
  seasonCount: 1,
  seasons: [{ seasonNumber: 1, name: 'Saison 1' }],
  lastAirDate: '2026-11-25',
  lastEpisodeToAir: {
    seasonNumber: 1,
    episodeNumber: 1,
    title: 'Le rivage',
    airDate: '2026-11-25',
  },
  nextEpisodeToAir: {
    seasonNumber: 1,
    episodeNumber: 2,
    title: 'Contre-courant',
    airDate: '2026-12-02',
  },
};

describe('the Catalogue through the catalogue Edge Function', () => {
  it('searches in the Language it was made for, with the anon key and no session', async () => {
    const fetchMock = replyWith([comet]);

    const results = await inEnglish.search('  comet ');

    expect(results).toEqual([comet]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      'https://project.supabase.co/functions/v1/catalogue/search?language=en&q=comet',
    );
    expect(init.method).toBe('GET');
    expect(init.headers).toEqual({
      apikey: 'anon-key',
      Authorization: 'Bearer anon-key',
      'x-analytics-consent': 'yes',
    });
  });

  it('says no to the function when the person turned usage statistics off', async () => {
    const fetchMock = replyWith([]);
    const optedOut = createCatalogueFunctionProvider({
      ...project,
      language: 'fr',
      analyticsConsent: () => false,
    });

    await optedOut.trending();

    expect(fetchMock.mock.calls[0][1].headers).toMatchObject({ 'x-analytics-consent': 'no' });
  });

  it('asks nothing for a blank search', async () => {
    const fetchMock = replyWith([comet]);

    expect(await inEnglish.search('   ')).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reads Trending in its Language', async () => {
    const requests = answerWith(() => ({ body: [comet] }));

    expect(await inFrench.trending()).toEqual([comet]);
    expect(requests.map((r) => r.path)).toEqual(['/functions/v1/catalogue/trending?language=fr']);
  });

  it('reads a Series’ details, leaving out the Seasons the Catalogue copy holds', async () => {
    const requests = answerWith(() => ({ body: highTide }));

    const { seasons, ...details } = highTide;
    expect(await inFrench.getDetails(200001, 'tv')).toEqual(details);
    expect(requests.map((r) => r.path)).toEqual([
      '/functions/v1/catalogue/media/tv/200001?language=fr',
    ]);
  });

  it('answers null for a Media the Catalogue does not know', async () => {
    answerWith(() => ({ status: 404, body: { error: 'not_found' } }));

    expect(await inFrench.getDetails(999999999, 'movie')).toBeNull();
  });

  it('fails when the Catalogue cannot answer', async () => {
    answerWith(() => ({ status: 502, body: { error: 'unavailable' } }));

    await expect(inFrench.getDetails(1, 'tv')).rejects.toThrow(/502/);
    await expect(inFrench.search('dune')).rejects.toThrow(/502/);
  });

  it('fails on an answer that is not a list of Media', async () => {
    answerWith(() => ({ body: [{ tmdbId: '100002', title: 'Comet' }] }));

    await expect(inFrench.trending()).rejects.toThrow(/not a Media/);
  });

  it('ignores fields it does not read', async () => {
    answerWith(() => ({ body: [{ ...comet, popularity: 12.5, genreIds: [878] }] }));

    expect(await inFrench.trending()).toEqual([comet]);
  });

  it('leaves out an overview the function left out', async () => {
    const { overview, ...withoutOverview } = comet;
    answerWith(() => ({ body: [withoutOverview] }));

    const [result] = await inFrench.trending();

    expect(result).not.toHaveProperty('overview');
  });

  it('fails on a field of the wrong type', async () => {
    answerWith(() => ({ body: [{ ...comet, posterPath: 42 }] }));

    await expect(inFrench.trending()).rejects.toThrow(/not a Media/);
  });

  it('reads a Movie’s details with no status as a null status', async () => {
    answerWith(() => ({ body: { ...comet, seasonCount: 3 } }));

    expect(await inFrench.getDetails(100002, 'movie')).toEqual({ ...comet, status: null });
  });

  it('reads a Series with no last air date or Episodes as nulls', async () => {
    const { lastAirDate, lastEpisodeToAir, nextEpisodeToAir, seasons, ...bare } = highTide;
    answerWith(() => ({ body: bare }));

    expect(await inFrench.getDetails(200001, 'tv')).toEqual({
      ...bare,
      lastAirDate: null,
      lastEpisodeToAir: null,
      nextEpisodeToAir: null,
    });
  });

  it('fails on a Series without its Season count', async () => {
    const { seasonCount, ...withoutCount } = highTide;
    answerWith(() => ({ body: withoutCount }));

    await expect(inFrench.getDetails(200001, 'tv')).rejects.toThrow(/not a Media/);
  });

  it('fails on an Episode with a Season number that is not a whole number', async () => {
    answerWith(() => ({
      body: { ...highTide, nextEpisodeToAir: { ...highTide.nextEpisodeToAir, seasonNumber: 1.5 } },
    }));

    await expect(inFrench.getDetails(200001, 'tv')).rejects.toThrow(/not a Media/);
  });

  it('takes a Series’ status from its details', async () => {
    answerWith(() => ({ body: highTide }));

    expect(await inFrench.getShowStatus(200001)).toEqual({
      status: 'Returning Series',
      lastAirDate: '2026-11-25',
      lastEpisodeToAir: highTide.lastEpisodeToAir,
      nextEpisodeToAir: highTide.nextEpisodeToAir,
    });
  });

  it('serves the Media details query the hooks use', async () => {
    answerWith(() => ({ body: highTide }));
    const queryClient = new QueryClient();

    const details = await queryClient.fetchQuery(
      mediaDetailsQuery(inFrench, { mediaType: 'tv', tmdbId: 200001 }),
    );

    expect(details?.title).toBe('Marée haute');
  });

  it('has no TVDB ids, which only the phone’s NAS needs', async () => {
    await expect(inFrench.getTvdbId(200001)).rejects.toThrow(/TVDB/);
  });
});
