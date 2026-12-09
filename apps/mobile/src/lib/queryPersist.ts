import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';

/**
 * Disk copy of the query cache. Without it every cold start begins empty and
 * the home list can only appear once Supabase *and* TMDB have answered; with
 * it, the last session's lists are on screen immediately and refresh behind.
 *
 * Holds one account's data, so it must be wiped whenever the account changes
 * (the root layout hands `removeClient` to the AuthProvider) — otherwise the
 * previous user's entries would come back from disk on the next launch.
 */
export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'watchline-query-cache',
  throttleTime: 1_000,
});

/** A week — long enough to cover a holiday, short enough to stay plausible. */
export const QUERY_CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 7;

/**
 * Version of what the saved cache holds. Bump it whenever the shape of a
 * cached query changes (a key, or the data under a key): a saved cache from
 * another version is dropped instead of restored, so an update never shows
 * data in an old shape. Bumped by hand because over-the-air updates don't
 * change the app version.
 */
export const CACHE_VERSION = '2';

export const queryPersistOptions = {
  persister: queryPersister,
  maxAge: QUERY_CACHE_MAX_AGE,
  buster: CACHE_VERSION,
  // Only successful queries are worth restoring; a failed fetch should
  // retry on the next launch, not come back as stale truth.
  dehydrateOptions: {
    shouldDehydrateQuery: (query) => query.state.status === 'success',
  },
} satisfies Omit<PersistQueryClientOptions, 'queryClient'>;
