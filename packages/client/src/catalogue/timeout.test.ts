import { createCatalogueFunctionProvider } from '@watchline/client';
import { createTmdbMediaProvider } from './tmdb';

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
});

const stallingHeaders = ((_url: string, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
  })) as typeof fetch;

const stallingBody = (async (_url: string, init?: RequestInit) =>
  new Response(
    new ReadableStream({
      start(controller) {
        init?.signal?.addEventListener('abort', () => controller.error(init.signal?.reason));
      },
    }),
  )) as typeof fetch;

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
    ['its headers', stallingHeaders],
    ['its body', stallingBody],
  ])('fails with a TimeoutError on %s, so the screen can stop waiting', async (_part, stalling) => {
    global.fetch = stalling;

    await expect(provider.search('dune')).rejects.toMatchObject({ name: 'TimeoutError' });
  });
});
