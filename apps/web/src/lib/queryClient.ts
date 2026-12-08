import { MutationCache, QueryClient } from '@tanstack/react-query';

import { toasts } from '../toast/appToasts';

/** The web's query cache. It lives in memory only, with no persister: nothing about an
 *  account outlives the tab. A failed change shows in a toast, unless the page that asked
 *  explains it (an `EntryError`). */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
  mutationCache: new MutationCache({ onError: (error) => toasts.failed(error) }),
});
