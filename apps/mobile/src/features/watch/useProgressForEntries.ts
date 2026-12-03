import { useQuery } from '@tanstack/react-query';

import { fetchProgressForEntries } from '@/features/episodes/api';
import { useClient } from '@/lib/clientContext';
import { watchKeys } from './watchKeys';

/** The Marks of several Watch Entries, in one request; nothing is read for no entries. */
export function useProgressForEntries(entryIds: string[]) {
  const client = useClient();
  return useQuery({
    queryKey: watchKeys.progressAll(entryIds),
    queryFn: () => fetchProgressForEntries(client, entryIds),
    enabled: entryIds.length > 0,
  });
}
