import { MutationCache, QueryClient } from '@tanstack/react-query';

import { toasts } from '../toast/appToasts';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
  mutationCache: new MutationCache({ onError: (error) => toasts.failed(error) }),
});
