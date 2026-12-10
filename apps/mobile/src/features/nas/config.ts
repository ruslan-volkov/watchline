import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import {
  type ArrConfig,
  type ArrService,
  type ArrSettings,
  type NasConfig,
  type NasSettings,
  SERVICES,
} from '@watchline/client';

// Each service's settings sync with the User through Supabase; its API key stays in this
// device's keychain and never leaves it (docs/adr/0001). The key must never sit in React
// Query either: the query cache is persisted to AsyncStorage in clear (see queryPersist.ts).
// Keys are held per User: another User's synced address must never be sent this User's key.
const secretKey = (userId: string, service: ArrService) => `watchline-nas-${userId}-${service}-key`;
// Where a device kept its settings and key before they synced; read only to move them once.
const localSettingsKey = (service: ArrService) => `watchline-nas-${service}`;
const localSecretKey = (service: ArrService) => `watchline-nas-${service}-key`;
// The User's settings as last synced on this device, read when Supabase can't be reached so
// the NAS on the home network still answers. Settings only: the keys stay in the keychain.
const syncedCopyKey = (userId: string) => `watchline-nas-${userId}-synced`;

/**
 * Accepts what people type or paste (`192.168.1.20:7878`, `nas.local/radarr/`)
 * and returns `scheme://host[:port][/base]` without a trailing slash, or null
 * when it isn't an address. A missing scheme means plain http: that is what a
 * box on the home network answers.
 */
export function normalizeUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (!parsed.hostname) return null;
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

/** The User's NAS settings on Supabase, bound to the signed-in User. */
export interface NasSettingsStore {
  userId: string;
  fetch: () => Promise<NasSettings>;
  save: (service: ArrService, settings: ArrSettings) => Promise<void>;
  remove: (service: ArrService) => Promise<void>;
}

export type ApiKeys = Partial<Record<ArrService, string>>;

/**
 * `settings` is what the User has set up, `apiKeys` the keys this device holds for them. A
 * service with settings and no key needs its key only.
 */
export interface NasSetup {
  settings: NasSettings;
  apiKeys: ApiKeys;
}

/** The services this device can call: those with settings and an API key. */
export function nasConfig({ settings, apiKeys }: NasSetup): NasConfig {
  const config: NasConfig = {};
  for (const service of SERVICES) {
    const serviceSettings = settings[service];
    const apiKey = apiKeys[service];
    if (serviceSettings && apiKey) config[service] = { ...serviceSettings, apiKey };
  }
  return config;
}

async function readLocalSettings(service: ArrService): Promise<ArrSettings | null> {
  const raw = await AsyncStorage.getItem(localSettingsKey(service));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ArrSettings;
  } catch {
    return null;
  }
}

async function readSyncedCopy(userId: string): Promise<NasSettings> {
  const raw = await AsyncStorage.getItem(syncedCopyKey(userId));
  if (!raw) return {};
  try {
    return JSON.parse(raw) as NasSettings;
  } catch {
    return {};
  }
}

const writeSyncedCopy = (userId: string, settings: NasSettings) =>
  AsyncStorage.setItem(syncedCopyKey(userId), JSON.stringify(settings));

/**
 * The settings of one service: the synced ones, or else the ones this device kept before
 * they synced, uploaded once and then dropped. A failed upload keeps them for the next load.
 */
async function syncService(
  store: NasSettingsStore,
  service: ArrService,
  synced: ArrSettings | undefined,
): Promise<ArrSettings | undefined> {
  const local = await readLocalSettings(service);
  if (!local) return synced;
  if (!synced) {
    try {
      await store.save(service, local);
    } catch {
      return local;
    }
  }
  await AsyncStorage.removeItem(localSettingsKey(service));
  return synced ?? local;
}

/** The User's API key for a service; a key kept before keys were per User goes to the first
 *  User who signs in, like the settings kept with it. */
async function readApiKey(userId: string, service: ArrService): Promise<string | null> {
  const own = await SecureStore.getItemAsync(secretKey(userId, service));
  if (own) return own;
  const local = await SecureStore.getItemAsync(localSecretKey(service));
  if (!local) return null;
  await SecureStore.setItemAsync(secretKey(userId, service), local);
  await SecureStore.deleteItemAsync(localSecretKey(service));
  return local;
}

/**
 * The User's setup on this device. When Supabase can't be reached, the settings last synced
 * here stand in, so a device that holds its keys still reaches its NAS.
 */
export async function loadNasSetup(store: NasSettingsStore): Promise<NasSetup> {
  let synced: NasSettings;
  let reached = true;
  try {
    synced = await store.fetch();
  } catch {
    synced = await readSyncedCopy(store.userId);
    reached = false;
  }
  const setup: NasSetup = { settings: {}, apiKeys: {} };
  await Promise.all(
    SERVICES.map(async (service) => {
      const [settings, apiKey] = await Promise.all([
        syncService(store, service, synced[service]),
        readApiKey(store.userId, service),
      ]);
      if (!settings) return;
      setup.settings[service] = settings;
      if (apiKey) setup.apiKeys[service] = apiKey;
    }),
  );
  if (reached) await writeSyncedCopy(store.userId, setup.settings);
  return setup;
}

export async function saveArrConfig(
  store: NasSettingsStore,
  service: ArrService,
  config: ArrConfig,
): Promise<void> {
  const { apiKey, ...settings } = config;
  await store.save(service, settings);
  await SecureStore.setItemAsync(secretKey(store.userId, service), apiKey);
  const copy = await readSyncedCopy(store.userId);
  await writeSyncedCopy(store.userId, { ...copy, [service]: settings });
}

/** Forgets a service for the User on every device, and its API key on this one. */
export async function clearArrConfig(store: NasSettingsStore, service: ArrService): Promise<void> {
  await store.remove(service);
  const { [service]: _cleared, ...copy } = await readSyncedCopy(store.userId);
  await Promise.all([
    writeSyncedCopy(store.userId, copy),
    SecureStore.deleteItemAsync(secretKey(store.userId, service)),
    SecureStore.deleteItemAsync(localSecretKey(service)),
    AsyncStorage.removeItem(localSettingsKey(service)),
  ]);
}

/** Forgets the User's API keys and synced settings on this device, and anything kept before
 *  settings synced. */
export async function forgetNasOnDevice(userId: string): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(syncedCopyKey(userId)),
    ...SERVICES.flatMap((service) => [
      SecureStore.deleteItemAsync(secretKey(userId, service)),
      SecureStore.deleteItemAsync(localSecretKey(service)),
      AsyncStorage.removeItem(localSettingsKey(service)),
    ]),
  ]);
}
