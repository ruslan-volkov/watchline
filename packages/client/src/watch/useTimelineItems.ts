import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { useClient, useSession } from '../clientContext';
import { fetchTimelineItems } from './api';
import { useHiddenMedia } from './pendingRemoval';
import { watchKeys } from './watchKeys';
import type { TimelineItem } from '@watchline/domain';

/**
 * What's coming up for the signed-in user, as the database decides it (timeline_items()):
 * every Watchlist title and Next Episode, dated or not. Split them with groupTimeline.
 * Cached and saved to disk like the other watch lists, so offline shows what it last knew;
 * a Mark or Unmark moves it at once (useMarkEpisodes), and any Status-moving change
 * refreshes it (useSettleEntryChange). An entry whose Remove waits on its Undo toast is left
 * out (useRemoveWithUndo).
 */
export function useTimelineItems() {
  const client = useClient();
  const userId = useSession()?.userId;
  const hidden = useHiddenMedia();
  const select = useCallback(
    (items: TimelineItem[]) =>
      hidden.size ? items.filter((item) => !hidden.has(item.mediaId)) : items,
    [hidden],
  );

  return useQuery<TimelineItem[]>({
    queryKey: watchKeys.timeline(),
    queryFn: () => fetchTimelineItems(client),
    enabled: !!userId,
    select,
  });
}
