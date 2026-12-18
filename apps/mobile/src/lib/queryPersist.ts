import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { type QueryClient, useIsRestoring, useQueryClient } from '@tanstack/react-query';
import type {
  PersistedClient,
  Persister,
  PersistQueryClientOptions,
} from '@tanstack/react-query-persist-client';
import { resetCatalogueText } from '@watchline/client';
import type { Language } from '@watchline/i18n';
import { useEffect } from 'react';

/** A week — long enough to cover a holiday, short enough to stay plausible. */
export const QUERY_CACHE_MAX_AGE = 1000 * 60 * 60 * 24 * 7;

export const CACHE_VERSION = '3';

type KeptClient = PersistedClient & { language?: Language | null };

export function createKeptQueryCache() {
  const stored = createAsyncStoragePersister({
    storage: AsyncStorage,
    key: 'watchline-query-cache',
    throttleTime: 1_000,
  });
  let restoredIn: Language | null = null;
  let followed: Language | null = null;
  const readIn = () => followed ?? restoredIn;

  const persister: Persister = {
    persistClient: (client) =>
      stored.persistClient({ ...client, language: readIn() } as KeptClient),
    restoreClient: async () => {
      const kept = (await stored.restoreClient()) as KeptClient | undefined;
      restoredIn = kept?.language ?? null;
      return kept;
    },
    removeClient: () => stored.removeClient(),
  };

  return {
    persistOptions: {
      persister,
      maxAge: QUERY_CACHE_MAX_AGE,
      buster: CACHE_VERSION,
      dehydrateOptions: {
        shouldDehydrateQuery: (query) => query.state.status === 'success',
      },
    } satisfies Omit<PersistQueryClientOptions, 'queryClient'>,

    drop: () => persister.removeClient(),

    async followLanguage(queryClient: QueryClient, language: Language): Promise<void> {
      const shownIn = readIn() ?? language;
      followed = language;
      if (shownIn !== language) await resetCatalogueText(queryClient);
    },
  };
}

export const keptQueryCache = createKeptQueryCache();

export function useKeptQueryCacheFollowsLanguage(language: Language | null): void {
  const queryClient = useQueryClient();
  const restoring = useIsRestoring();

  useEffect(() => {
    if (restoring || language === null) return;
    void keptQueryCache.followLanguage(queryClient, language);
  }, [restoring, language, queryClient]);
}
