import { QueryClient } from '@tanstack/react-query';

import { fakeFetch } from '@watchline/functions/_shared/fakeFetch';
import { answerWith, replyWith } from '../fakeSupabase';
import { mediaDetailsQuery } from '../media/mediaDetails';
import { createCatalogueFunctionProvider } from '@watchline/client';
import { CatalogueReplyError } from './catalogueReplyError';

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

  it('fails with the status when the Catalogue cannot answer', async () => {
    answerWith(() => ({ status: 502, body: { error: 'unavailable' } }));

    await expect(inFrench.getDetails(1, 'tv')).rejects.toEqual(
      new CatalogueReplyError('http', 'The catalogue function answered 502 on /media/tv/1', 502),
    );
    await expect(inFrench.search('dune')).rejects.toMatchObject({ kind: 'http', status: 502 });
  });

  it('names the bad field of a result and its expected type, never its value', async () => {
    answerWith(() => ({ body: [comet, { ...comet, tmdbId: '100002-secret' }] }));

    const failure = inFrench.trending();

    await expect(failure).rejects.toBeInstanceOf(CatalogueReplyError);
    await expect(failure).rejects.toMatchObject({ kind: 'unexpected-reply' });
    await expect(failure).rejects.toThrow('[1].tmdbId: expected number');
    await expect(failure).rejects.not.toThrow(/secret/);
  });

  it('fails on a result that is missing a field it has no fallback for', async () => {
    const { title, ...untitled } = comet;
    answerWith(() => ({ body: [untitled] }));

    await expect(inFrench.search('comet')).rejects.toThrow('[0].title: missing');
  });

  it('fails on a count that is not a whole number', async () => {
    answerWith(() => ({ body: { ...highTide, seasonCount: 1.5 } }));

    await expect(inFrench.getDetails(200001, 'tv')).rejects.toThrow(
      'seasonCount: expected integer',
    );
  });

  it('fails on an answer that is not a list', async () => {
    answerWith(() => ({ body: { results: [comet] } }));

    await expect(inFrench.trending()).rejects.toThrow('reply: expected Array');
  });

  it('fails on an answer that is not JSON, as a reply it cannot read', async () => {
    global.fetch = fakeFetch(() => new Response('<html>Sign in</html>')).fetch;

    await expect(inFrench.trending()).rejects.toMatchObject({
      name: 'CatalogueReplyError',
      kind: 'unexpected-reply',
    });
  });

  it('reads a Series whose status, dates and Episodes are missing or null as having none', async () => {
    const { status, lastAirDate, lastEpisodeToAir, nextEpisodeToAir, seasons, overview, ...bare } =
      highTide;
    answerWith(() => ({ body: { ...bare, status: null, lastEpisodeToAir: null } }));

    expect(await inFrench.getDetails(200001, 'tv')).toEqual({
      ...bare,
      status: null,
      lastAirDate: null,
      lastEpisodeToAir: null,
      nextEpisodeToAir: null,
    });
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

  it('reads a Media’s Similar Media in its Language', async () => {
    const requests = answerWith(() => ({ body: [comet] }));

    expect(await inEnglish.similar(100005, 'movie')).toEqual([comet]);
    expect(requests.map((r) => r.path)).toEqual([
      '/functions/v1/catalogue/media/movie/100005/similar?language=en',
    ]);
  });

  it('reads an empty list as no Similar Media', async () => {
    answerWith(() => ({ body: [] }));

    expect(await inFrench.similar(200001, 'tv')).toEqual([]);
  });

  it('has no Similar Media for a Media the Catalogue does not know', async () => {
    answerWith(() => ({ status: 404, body: { error: 'not_found' } }));

    expect(await inFrench.similar(999999999, 'movie')).toEqual([]);
  });

  it('fails with the status when the Catalogue cannot list Similar Media', async () => {
    answerWith(() => ({ status: 502, body: { error: 'unavailable' } }));

    await expect(inFrench.similar(1, 'tv')).rejects.toMatchObject({ kind: 'http', status: 502 });
  });

  it('has no TVDB ids, which only the phone’s NAS needs', async () => {
    await expect(inFrench.getTvdbId(200001)).rejects.toThrow(/TVDB/);
  });
});
