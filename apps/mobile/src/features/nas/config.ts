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

const secretKey = (userId: string, service: ArrService) => `watchline-nas-${userId}-${service}-key`;
const preSyncSettingsKey = (service: ArrService) => `watchline-nas-${service}`;
const preSyncSecretKey = (service: ArrService) => `watchline-nas-${service}-key`;
const offlineSettingsCopyKey = (userId: string) => `watchline-nas-${userId}-synced`;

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

export interface NasSettingsStore {
  userId: string;
  fetch: () => Promise<NasSettings>;
  save: (service: ArrService, settings: ArrSettings) => Promise<void>;
  remove: (service: ArrService) => Promise<void>;
}

export type ApiKeys = Partial<Record<ArrService, string>>;

export interface NasSetup {
  settings: NasSettings;
  apiKeys: ApiKeys;
}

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
  const raw = await AsyncStorage.getItem(preSyncSettingsKey(service));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ArrSettings;
  } catch {
    return null;
  }
}

async function readSyncedCopy(userId: string): Promise<NasSettings> {
  const raw = await AsyncStorage.getItem(offlineSettingsCopyKey(userId));
  if (!raw) return {};
  try {
    return JSON.parse(raw) as NasSettings;
  } catch {
    return {};
  }
}

const writeSyncedCopy = (userId: string, settings: NasSettings) =>
  AsyncStorage.setItem(offlineSettingsCopyKey(userId), JSON.stringify(settings));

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
  await AsyncStorage.removeItem(preSyncSettingsKey(service));
  return synced ?? local;
}

async function readApiKey(userId: string, service: ArrService): Promise<string | null> {
  const own = await SecureStore.getItemAsync(secretKey(userId, service));
  if (own) return own;
  const local = await SecureStore.getItemAsync(preSyncSecretKey(service));
  if (!local) return null;
  await SecureStore.setItemAsync(secretKey(userId, service), local);
  await SecureStore.deleteItemAsync(preSyncSecretKey(service));
  return local;
}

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

export async function clearArrConfig(store: NasSettingsStore, service: ArrService): Promise<void> {
  await store.remove(service);
  const { [service]: _cleared, ...copy } = await readSyncedCopy(store.userId);
  await Promise.all([
    writeSyncedCopy(store.userId, copy),
    SecureStore.deleteItemAsync(secretKey(store.userId, service)),
    SecureStore.deleteItemAsync(preSyncSecretKey(service)),
    AsyncStorage.removeItem(preSyncSettingsKey(service)),
  ]);
}

export async function forgetNasOnDevice(userId: string): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(offlineSettingsCopyKey(userId)),
    ...SERVICES.flatMap((service) => [
      SecureStore.deleteItemAsync(secretKey(userId, service)),
      SecureStore.deleteItemAsync(preSyncSecretKey(service)),
      AsyncStorage.removeItem(preSyncSettingsKey(service)),
    ]),
  ]);
}
