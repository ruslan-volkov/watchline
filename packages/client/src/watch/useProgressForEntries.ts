import { useQuery } from '@tanstack/react-query';

import { fetchProgressForEntries } from '../episodes/api';
import { watchKeys } from './watchKeys';
import { useClient } from '../clientContext';

export function useProgressForEntries(entryIds: string[]) {
  const client = useClient();
  return useQuery({
    queryKey: watchKeys.progressAll(entryIds),
    queryFn: () => fetchProgressForEntries(client, entryIds),
    enabled: entryIds.length > 0,
  });
}
