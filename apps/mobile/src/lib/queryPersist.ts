import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client';

export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'watchline-query-cache',
  throttleTime: 1_000,
});

/** A week — long enough to cover a holiday, short enough to stay plausible. */
export const QUERY_CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 7;

export const CACHE_VERSION = '2';

export const queryPersistOptions = {
  persister: queryPersister,
  maxAge: QUERY_CACHE_MAX_AGE,
  buster: CACHE_VERSION,
  dehydrateOptions: {
    shouldDehydrateQuery: (query) => query.state.status === 'success',
  },
} satisfies Omit<PersistQueryClientOptions, 'queryClient'>;
