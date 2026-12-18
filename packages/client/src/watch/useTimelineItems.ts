import { useQuery } from '@tanstack/react-query';

import { useClient, useLanguage, useSession } from '../clientContext';
import { fetchTimelineItems } from './api';
import { useWithoutHiddenMedia } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { TimelineItem } from '@watchline/domain';

const mediaIdOf = (item: TimelineItem) => item.mediaId;

export function useTimelineItems() {
  const client = useClient();
  const userId = useSession()?.userId;
  const language = useLanguage();
  const select = useWithoutHiddenMedia(mediaIdOf);

  return useQuery<TimelineItem[]>({
    queryKey: watchKeys.timeline(),
    queryFn: () => fetchTimelineItems(client, language),
    enabled: !!userId,
    select,
  });
}
