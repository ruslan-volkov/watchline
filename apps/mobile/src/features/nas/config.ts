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
const secretKey = (service: ArrService) => `watchline-nas-${service}-key`;
// Where a device kept its settings before they synced; read only to upload them once.
const localSettingsKey = (service: ArrService) => `watchline-nas-${service}`;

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
  fetch: () => Promise<NasSettings>;
  save: (service: ArrService, settings: ArrSettings) => Promise<void>;
  remove: (service: ArrService) => Promise<void>;
}

/**
 * `settings` is what the User has set up, `config` the services this device can call: those
 * whose API key it holds. A service in the first and not the second needs its key only.
 */
export interface NasSetup {
  settings: NasSettings;
  config: NasConfig;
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

export async function loadNasSetup(store: NasSettingsStore): Promise<NasSetup> {
  const synced = await store.fetch();
  const setup: NasSetup = { settings: {}, config: {} };
  await Promise.all(
    SERVICES.map(async (service) => {
      const [settings, apiKey] = await Promise.all([
        syncService(store, service, synced[service]),
        SecureStore.getItemAsync(secretKey(service)),
      ]);
      if (!settings) return;
      setup.settings[service] = settings;
      if (apiKey) setup.config[service] = { ...settings, apiKey };
    }),
  );
  return setup;
}

export async function saveArrConfig(
  store: NasSettingsStore,
  service: ArrService,
  config: ArrConfig,
): Promise<void> {
  const { apiKey, ...settings } = config;
  await store.save(service, settings);
  await SecureStore.setItemAsync(secretKey(service), apiKey);
}

/** Forgets a service for the User on every device, and its API key on this one. */
export async function clearArrConfig(store: NasSettingsStore, service: ArrService): Promise<void> {
  await store.remove(service);
  await Promise.all([
    SecureStore.deleteItemAsync(secretKey(service)),
    AsyncStorage.removeItem(localSettingsKey(service)),
  ]);
}

/** Forgets every API key on this device, and any settings not yet uploaded. */
export async function forgetNasOnDevice(): Promise<void> {
  await Promise.all(
    SERVICES.flatMap((service) => [
      SecureStore.deleteItemAsync(secretKey(service)),
      AsyncStorage.removeItem(localSettingsKey(service)),
    ]),
  );
}
