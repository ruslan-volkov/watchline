import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';
import {
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/react-query-persist-client';
import { friendKeys, watchKeys } from '@watchline/client';
import type { Language } from '@watchline/i18n';

import { CACHE_VERSION, createKeptQueryCache } from './queryPersist';

// The persist client ships its own copy of query-core, whose QueryClient type
// differs from react-query's only in its private fields. The object is the same.
type PersistedClient = Parameters<typeof persistQueryClientSave>[0]['queryClient'];

const key = ['some', 'query'];
const TANSTACK_DEFAULT_BUSTER = '';
const VERSION_BEFORE_THE_LANGUAGE_WAS_KEPT = '2';
const holdingCatalogueText = watchKeys.entries();
const holdingNoCatalogueText = friendKeys.friendships();
const clients: QueryClient[] = [];

function newClient() {
  const qc = new QueryClient();
  clients.push(qc);
  return qc;
}

const persisted = (qc: QueryClient) => qc as unknown as PersistedClient;

async function launch() {
  const qc = newClient();
  const kept = createKeptQueryCache();
  await persistQueryClientRestore({ queryClient: persisted(qc), ...kept.persistOptions });
  return { qc, kept };
}

async function savedBy(
  qc: QueryClient,
  kept = createKeptQueryCache(),
  buster = kept.persistOptions.buster,
) {
  await persistQueryClientSave({ queryClient: persisted(qc), ...kept.persistOptions, buster });
}

function clientWithSavedQuery() {
  const qc = newClient();
  qc.setQueryData(key, 'saved');
  return qc;
}

async function closedAfterReadingIn(language: Language) {
  const qc = newClient();
  const kept = createKeptQueryCache();
  await kept.followLanguage(qc, language);
  qc.setQueryData(holdingCatalogueText, [`entries in ${language}`]);
  qc.setQueryData(holdingNoCatalogueText, ['friendships']);
  await savedBy(qc, kept);
}

const holds = (qc: QueryClient, queryKey: readonly unknown[]) =>
  qc.getQueryData(queryKey) !== undefined;

// Drops cached queries and their garbage-collection timers, which would
// otherwise keep Jest running.
afterEach(async () => {
  for (const qc of clients.splice(0)) qc.clear();
  await AsyncStorage.clear();
});

describe('the saved query cache', () => {
  it('comes back on the next launch of the same version', async () => {
    await savedBy(clientWithSavedQuery());

    const { qc } = await launch();

    expect(qc.getQueryData(key)).toBe('saved');
  });

  it.each([
    ['before cache versions existed', TANSTACK_DEFAULT_BUSTER],
    ['before it kept its Language', VERSION_BEFORE_THE_LANGUAGE_WAS_KEPT],
  ])('is dropped, not restored, when it was saved %s', async (_when, buster) => {
    await savedBy(clientWithSavedQuery(), createKeptQueryCache(), buster);

    const { qc } = await launch();

    expect(qc.getQueryData(key)).toBeUndefined();
  });

  it('has a version newer than the one before it kept its Language', () => {
    expect(CACHE_VERSION).not.toBe(VERSION_BEFORE_THE_LANGUAGE_WAS_KEPT);
  });
});

describe('the saved query cache follows the Language once the profile loads', () => {
  it('resets its Catalogue queries when it was read in another Language than the User’s', async () => {
    await closedAfterReadingIn('fr');
    const { qc, kept } = await launch();

    await kept.followLanguage(qc, 'en');

    expect(holds(qc, holdingCatalogueText)).toBe(false);
    expect(holds(qc, holdingNoCatalogueText)).toBe(true);
  });

  it('resets them the other way round too', async () => {
    await closedAfterReadingIn('en');
    const { qc, kept } = await launch();

    await kept.followLanguage(qc, 'fr');

    expect(holds(qc, holdingCatalogueText)).toBe(false);
  });

  it('keeps them when it was read in the User’s Language', async () => {
    await closedAfterReadingIn('en');
    const { qc, kept } = await launch();

    await kept.followLanguage(qc, 'en');

    expect(qc.getQueryData(holdingCatalogueText)).toEqual(['entries in en']);
  });

  it('keeps the Language it was read in when saved again before the profile loads', async () => {
    await closedAfterReadingIn('fr');
    const first = await launch();
    await savedBy(first.qc, first.kept);
    const { qc, kept } = await launch();

    await kept.followLanguage(qc, 'en');

    expect(holds(qc, holdingCatalogueText)).toBe(false);
  });

  it('resets them when the Language changes while the app is open, and saves the new one', async () => {
    await closedAfterReadingIn('fr');
    const first = await launch();
    await first.kept.followLanguage(first.qc, 'fr');

    await first.kept.followLanguage(first.qc, 'en');
    expect(holds(first.qc, holdingCatalogueText)).toBe(false);
    first.qc.setQueryData(holdingCatalogueText, ['entries in en']);
    await savedBy(first.qc, first.kept);

    const { qc, kept } = await launch();
    await kept.followLanguage(qc, 'en');
    expect(qc.getQueryData(holdingCatalogueText)).toEqual(['entries in en']);
  });
});
