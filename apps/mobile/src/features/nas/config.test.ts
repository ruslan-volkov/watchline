import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ArrService, ArrSettings, NasSettings } from '@watchline/client';
import {
  clearArrConfig,
  forgetNasOnDevice,
  loadNasSetup,
  type NasSettingsStore,
  nasConfig,
  normalizeUrl,
  saveArrConfig,
} from './config';

// The keychain is native; this stands in for it.
const mockKeychain = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockKeychain.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    mockKeychain.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    mockKeychain.delete(key);
  },
}));

/** A User's settings on Supabase, held in memory. Every value it is sent is recorded. */
function syncedStore(initial: NasSettings = {}, userId = 'alice') {
  const settings: NasSettings = { ...initial };
  const sent: unknown[] = [];
  const store: NasSettingsStore = {
    userId,
    fetch: async () => ({ ...settings }),
    save: async (service: ArrService, value: ArrSettings) => {
      sent.push(value);
      settings[service] = value;
    },
    remove: async (service: ArrService) => {
      delete settings[service];
    },
  };
  return { store, settings, sent };
}

const radarr = {
  url: 'http://192.168.1.20:7878',
  apiKey: 'radarr-secret-key',
  qualityProfileId: 4,
  rootFolderPath: '/data/media/movies',
};
const { apiKey: _radarrKey, ...radarrSettings } = radarr;

/** What a device set up before settings synced holds: settings in AsyncStorage, key in the
 *  keychain. */
async function setUpBeforeSync() {
  await AsyncStorage.setItem('watchline-nas-radarr', JSON.stringify(radarrSettings));
  mockKeychain.set('watchline-nas-radarr-key', radarr.apiKey);
}

/** What the app sees once a User's setup is loaded on this device. */
async function load(store: NasSettingsStore) {
  const setup = await loadNasSetup(store);
  return { settings: setup.settings, config: nasConfig(setup) };
}

const keychainHolds = (secret: string) => [...mockKeychain.values()].includes(secret);

beforeEach(async () => {
  mockKeychain.clear();
  await AsyncStorage.clear();
});

describe('normalizeUrl', () => {
  it('assumes http when no scheme is typed', () => {
    expect(normalizeUrl('192.168.1.20:7878')).toBe('http://192.168.1.20:7878');
  });

  it('keeps https and drops trailing slashes', () => {
    expect(normalizeUrl(' https://nas.tailnet.ts.net:7878/ ')).toBe(
      'https://nas.tailnet.ts.net:7878',
    );
  });

  it('keeps a base path used behind a reverse proxy', () => {
    expect(normalizeUrl('nas.local/radarr/')).toBe('http://nas.local/radarr');
  });

  it('rejects input that is not an address', () => {
    expect(normalizeUrl('')).toBeNull();
    expect(normalizeUrl('   ')).toBeNull();
    expect(normalizeUrl('pas une adresse')).toBeNull();
  });
});

describe('NAS setup synced with the User', () => {
  it('round-trips a service', async () => {
    const { store } = syncedStore();
    await saveArrConfig(store, 'radarr', radarr);
    expect(await load(store)).toEqual({
      settings: { radarr: radarrSettings },
      config: { radarr },
    });
  });

  it('syncs the settings and keeps the API key on the device', async () => {
    const { store, settings, sent } = syncedStore();

    await saveArrConfig(store, 'radarr', radarr);

    expect(settings).toEqual({ radarr: radarrSettings });
    expect(JSON.stringify(sent)).not.toContain(radarr.apiKey);
    const stored = await AsyncStorage.multiGet(await AsyncStorage.getAllKeys());
    expect(JSON.stringify(stored)).not.toContain(radarr.apiKey);
  });

  it('asks a device with synced settings for the API key only', async () => {
    const { store } = syncedStore({ radarr: radarrSettings });

    expect(await load(store)).toEqual({ settings: { radarr: radarrSettings }, config: {} });
  });

  it('uses this device’s API key with settings saved on another device', async () => {
    const { store } = syncedStore();
    await saveArrConfig(store, 'radarr', radarr);
    const elsewhere = { ...radarrSettings, url: 'http://nas.local:7878', qualityProfileId: 6 };
    await store.save('radarr', elsewhere);

    expect((await load(store)).config).toEqual({
      radarr: { ...elsewhere, apiKey: radarr.apiKey },
    });
  });

  it('clearing one service leaves the other alone', async () => {
    const { store } = syncedStore();
    await saveArrConfig(store, 'radarr', radarr);
    await saveArrConfig(store, 'sonarr', {
      ...radarr,
      url: 'http://192.168.1.20:8989',
      apiKey: 'sonarr-key',
    });

    await clearArrConfig(store, 'sonarr');

    expect(await load(store)).toEqual({
      settings: { radarr: radarrSettings },
      config: { radarr },
    });
    expect(keychainHolds('sonarr-key')).toBe(false);
  });

  it('forgets the User’s API keys on this device, and only theirs', async () => {
    const { store } = syncedStore();
    await saveArrConfig(store, 'radarr', radarr);
    await saveArrConfig(store, 'sonarr', { ...radarr, apiKey: 'sonarr-key' });
    const bob = syncedStore({}, 'bob');
    await saveArrConfig(bob.store, 'radarr', { ...radarr, apiKey: 'bob-key' });

    await forgetNasOnDevice('alice');

    expect([...mockKeychain.values()]).toEqual(['bob-key']);
  });

  it('never gives one User’s API key to another User signed in on this device', async () => {
    const { store } = syncedStore();
    await saveArrConfig(store, 'radarr', radarr);
    const bobs = { ...radarrSettings, url: 'http://bob.example:7878' };
    const bob = syncedStore({ radarr: bobs }, 'bob');

    expect(await load(bob.store)).toEqual({ settings: { radarr: bobs }, config: {} });
    expect((await load(store)).config).toEqual({ radarr });
  });
});

/** The same User's store with Supabase out of reach: every call fails. */
const offline = (store: NasSettingsStore): NasSettingsStore => {
  const fail = async () => {
    throw new Error('network_unreachable');
  };
  return { ...store, fetch: fail, save: fail, remove: fail };
};

describe('when Supabase can’t be reached', () => {
  it('uses the settings last synced on this device, so the NAS still answers', async () => {
    const { store } = syncedStore();
    await saveArrConfig(store, 'radarr', radarr);

    expect(await load(offline(store))).toEqual({
      settings: { radarr: radarrSettings },
      config: { radarr },
    });
  });

  it('uses the settings last loaded from another device', async () => {
    const { store } = syncedStore({ radarr: radarrSettings });
    await load(store);

    expect((await load(offline(store))).settings).toEqual({ radarr: radarrSettings });
  });

  it('keeps a cleared service cleared', async () => {
    const { store } = syncedStore();
    await saveArrConfig(store, 'radarr', radarr);
    await clearArrConfig(store, 'radarr');

    expect(await load(offline(store))).toEqual({ settings: {}, config: {} });
  });

  it('never shows one User the settings another User synced on this device', async () => {
    const { store } = syncedStore();
    await saveArrConfig(store, 'radarr', radarr);
    const bob = syncedStore({}, 'bob');

    expect(await load(offline(bob.store))).toEqual({ settings: {}, config: {} });
  });

  it('keeps nothing once the User is forgotten on this device', async () => {
    const { store } = syncedStore();
    await saveArrConfig(store, 'radarr', radarr);
    await forgetNasOnDevice('alice');

    expect(await load(offline(store))).toEqual({ settings: {}, config: {} });
  });
});

describe('a device set up before settings synced', () => {
  it('uploads its settings once, so the User doesn’t set up again', async () => {
    await setUpBeforeSync();
    const { store, settings } = syncedStore();

    expect(await load(store)).toEqual({
      settings: { radarr: radarrSettings },
      config: { radarr },
    });
    expect(settings).toEqual({ radarr: radarrSettings });

    // Deleted on another device since: this device doesn't bring it back.
    await store.remove('radarr');
    expect(await load(store)).toEqual({ settings: {}, config: {} });
  });

  it('keeps what is already synced rather than its own settings', async () => {
    await setUpBeforeSync();
    const synced = { ...radarrSettings, url: 'http://nas.local:7878' };
    const { store, sent } = syncedStore({ radarr: synced });

    expect((await load(store)).config).toEqual({
      radarr: { ...synced, apiKey: radarr.apiKey },
    });
    expect(sent).toEqual([]);
    expect(await AsyncStorage.getItem('watchline-nas-radarr')).toBeNull();
  });

  it('keeps its settings and tries again later when the upload fails', async () => {
    await setUpBeforeSync();
    const { store, settings } = syncedStore();
    const failing = { ...store, save: async () => Promise.reject(new Error('offline')) };

    expect((await load(failing)).config).toEqual({ radarr });

    expect(await load(store)).toEqual({
      settings: { radarr: radarrSettings },
      config: { radarr },
    });
    expect(settings).toEqual({ radarr: radarrSettings });
  });

  it('gives its API key to the first User who signs in, and to no one else', async () => {
    await setUpBeforeSync();
    const { store } = syncedStore();

    expect((await load(store)).config).toEqual({ radarr });

    const bob = syncedStore({ radarr: radarrSettings }, 'bob');
    expect((await load(bob.store)).config).toEqual({});
    expect((await load(store)).config).toEqual({ radarr });
  });

  it('ignores corrupted settings', async () => {
    await AsyncStorage.setItem('watchline-nas-radarr', '{not json');
    const { store, sent } = syncedStore();

    expect(await load(store)).toEqual({ settings: {}, config: {} });
    expect(sent).toEqual([]);
  });
});
