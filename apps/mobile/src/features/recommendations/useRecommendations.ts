import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useWatchEntries } from '@/features/watch/useWatchEntries';
import { useClient, useSession } from '@/lib/clientContext';
import { fetchRecommendations } from './api';
import { buildFeed } from '@watchline/domain';
import { recommendationKeys } from './recommendationKeys';

/** The feed of sent and received recommendations, and how many are still unseen. */
export function useRecommendations() {
  const client = useClient();
  const me = useSession()?.userId;

  const query = useQuery({
    queryKey: recommendationKeys.feed(),
    queryFn: () => fetchRecommendations(client),
    enabled: !!me,
  });
  const { data: entries } = useWatchEntries();

  const items = useMemo(
    () => buildFeed(query.data ?? [], me, new Set((entries ?? []).map((e) => e.media_id))),
    [query.data, me, entries],
  );
  const unseenCount = useMemo(() => items.filter((i) => i.unseen).length, [items]);

  return { isLoading: query.isLoading, items, unseenCount };
}
