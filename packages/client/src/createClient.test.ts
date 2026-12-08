import { fetchEntries } from './watch/api';
import { type Client, createClient } from './createClient';
import { answerWith, memoryStorage, replyWith } from './fakeSupabase';

const url = 'http://127.0.0.1:54321';
const anonKey = 'anon-key';

/** The key supabase-js stored the session under before the factory, for this URL. */
const sessionKey = 'sb-127-auth-token';

function storedSession(accessToken: string) {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  return JSON.stringify({
    access_token: accessToken,
    refresh_token: 'refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: expiresAt,
    user: { id: 'u1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '' },
  });
}

const media = { id: 'm1', title: 'Severance', media_type: 'tv' };
const row = {
  id: 'e1',
  user_id: 'u1',
  media_id: 'm1',
  media,
  watch_entry_notes: { notes: 'Bien' },
};

let client: Client | undefined;
const realFetch = global.fetch;

afterEach(() => {
  client?.auth.stopAutoRefresh();
  global.fetch = realFetch;
});

describe('createClient', () => {
  it('builds a client the api functions read through', async () => {
    const fetchMock = replyWith([row]);
    client = createClient({ storage: memoryStorage(), url, anonKey });

    const entries = await fetchEntries(client, 'u1');

    expect(entries).toEqual([{ id: 'e1', user_id: 'u1', media_id: 'm1', media, notes: 'Bien' }]);
    const [requested, init] = fetchMock.mock.calls[0];
    expect(String(requested)).toMatch(/^http:\/\/127\.0\.0\.1:54321\/rest\/v1\/watch_entries\?/);
    expect(String(requested)).toContain('user_id=eq.u1');
    expect(new Headers(init.headers).get('apikey')).toBe(anonKey);
  });

  it('keeps the session the app stored before the factory', async () => {
    const fetchMock = replyWith([]);
    client = createClient({
      storage: memoryStorage({ [sessionKey]: storedSession('stored-token') }),
      url,
      anonKey,
    });

    await fetchEntries(client, 'u1');

    const [, init] = fetchMock.mock.calls.at(-1);
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer stored-token');
  });
});

/** A browser page opened at `href`: just what supabase-js reads of `window` and `document`. */
function openPage(href: string) {
  const location = new URL(href);
  Object.assign(globalThis, {
    window: {
      location,
      history: { state: null, replaceState: () => undefined },
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    },
    // A tab in the background, so supabase-js starts no refresh timer the test would leave behind.
    document: { visibilityState: 'hidden' },
  });
}

function closePage() {
  Reflect.deleteProperty(globalThis, 'window');
  Reflect.deleteProperty(globalThis, 'document');
}

/** The address an e-mail link signs a User in at, with the session in its fragment. */
function signInLink() {
  const expiresAt = Math.floor(Date.now() / 1000) + 3600;
  return `https://watchline.example/#access_token=link-token&refresh_token=link-refresh&expires_in=3600&expires_at=${expiresAt}&token_type=bearer&type=signup`;
}

/** A project of its own per test: supabase-js warns when two clients in one page share the
 *  storage key it derives from the project's host. */
const projectUrl = (name: string) => `http://${name}.localhost:54321`;

describe('createClient in a browser', () => {
  afterEach(async () => {
    // In a browser supabase-js also opens a BroadcastChannel to other tabs, which would keep
    // Jest running.
    await client?.auth.dispose();
    closePage();
  });

  function answerAuth() {
    return answerWith(({ path }) =>
      path.startsWith('/auth/v1/user')
        ? { body: { id: 'u1', aud: 'authenticated', app_metadata: {}, user_metadata: {} } }
        : { body: [] },
    );
  }

  it('reads the session from the page address when asked to', async () => {
    openPage(signInLink());
    answerAuth();
    client = createClient({
      storage: memoryStorage(),
      url: projectUrl('detecting'),
      anonKey,
      detectSessionInUrl: true,
    });

    const { data } = await client.auth.getSession();

    expect(data.session?.access_token).toBe('link-token');
  });

  it('leaves the page address alone by default, as on mobile', async () => {
    openPage(signInLink());
    const requests = answerAuth();
    client = createClient({ storage: memoryStorage(), url: projectUrl('default'), anonKey });

    const { data } = await client.auth.getSession();

    expect(data.session).toBeNull();
    expect(requests).toEqual([]);
  });
});
