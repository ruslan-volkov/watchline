import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { useWatchEntries } from '../watch/useWatchEntries';
import { useClient, useLanguage, useSession } from '../clientContext';
import { fetchRecommendations } from './api';
import { recommendationKeys } from './recommendationKeys';
import { buildFeed } from '@watchline/domain';

export function useRecommendations() {
  const client = useClient();
  const me = useSession()?.userId;
  const language = useLanguage();

  const query = useQuery({
    queryKey: recommendationKeys.feed(),
    queryFn: () => fetchRecommendations(client, language),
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
