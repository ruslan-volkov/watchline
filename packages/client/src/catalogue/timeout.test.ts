import { createCatalogueFunctionProvider } from '@watchline/client';
import { fakeFetch, stalled, stalledBody } from '../../../../supabase/functions/_shared/fakeFetch';
import { createTmdbMediaProvider } from './tmdb';

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

const TIMEOUT_MS = 20;

const providers = {
  TMDB: createTmdbMediaProvider('token', 'fr', TIMEOUT_MS),
  'the catalogue function': createCatalogueFunctionProvider({
    supabaseUrl: 'https://project.supabase.co',
    anonKey: 'anon-key',
    analyticsConsent: () => true,
    language: 'fr',
    timeoutMs: TIMEOUT_MS,
  }),
};

describe.each(Object.entries(providers))('a Media Search when %s stalls', (_, provider) => {
  it.each([
    ['its headers', stalled],
    ['its body', stalledBody],
  ])('fails with a TimeoutError on %s, so the screen can stop waiting', async (_part, answer) => {
    global.fetch = fakeFetch(answer).fetch;

    await expect(provider.search('dune')).rejects.toMatchObject({ name: 'TimeoutError' });
  });
});
