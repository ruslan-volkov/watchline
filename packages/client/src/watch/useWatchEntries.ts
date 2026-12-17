import { useQuery } from '@tanstack/react-query';

import { useClient, useLanguage, useSession } from '../clientContext';
import { fetchEntries } from './api';
import { useWithoutHiddenMedia } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { EntryWithMedia } from '@watchline/domain';

const mediaIdOf = (e: EntryWithMedia) => e.media_id;

export function useWatchEntries() {
  const client = useClient();
  const userId = useSession()?.userId;
  const language = useLanguage();
  const select = useWithoutHiddenMedia(mediaIdOf);

  return useQuery<EntryWithMedia[]>({
    queryKey: watchKeys.entries(),
    queryFn: () => fetchEntries(client, userId as string, language),
    enabled: !!userId,
    select,
  });
}
