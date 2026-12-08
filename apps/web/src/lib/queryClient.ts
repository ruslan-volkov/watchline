import { QueryClient } from '@tanstack/react-query';

/** The web's query cache. It lives in memory only, with no persister: nothing about an
 *  account outlives the tab. */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});
