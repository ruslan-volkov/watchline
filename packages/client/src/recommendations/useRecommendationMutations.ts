import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { syncMedia } from '../media/syncMedia';
import {
  dismissRecommendation,
  markAdded,
  markAllSeen,
  nudgeRecommendation,
  sendRecommendation,
} from './api';
import { addToWatchlist } from './addToWatchlist';
import { recommendationKeys } from './recommendationKeys';
import { callerReportsFailures } from '../watch/mutationFailures';
import { useTrack } from '../watch/useTrack';
import { useAnalytics, useClient } from '../clientContext';
import { type MediaSummary, mediaSummary, type RecommendationItem } from '@watchline/domain';

/** Send, nudge, add and dismiss; all refresh the feed. */
export function useRecommendationMutations() {
  const client = useClient();
  const qc = useQueryClient();
  const track = useAnalytics();
  const { add } = useTrack('recommendations');

  const invalidate = useCallback(
    () => qc.invalidateQueries({ queryKey: recommendationKeys.all }),
    [qc],
  );

  const send = useMutation({
    mutationFn: async (vars: {
      summary: MediaSummary;
      recipientIds: string[];
      message: string | null;
    }) => {
      const { mediaId } = await syncMedia(client, {
        ref: { mediaType: vars.summary.mediaType, tmdbId: vars.summary.tmdbId },
      });
      await sendRecommendation(client, mediaId, vars.recipientIds, vars.message);
    },
    onSuccess: (_result, vars) => {
      invalidate();
      track('recommendation_sent', {
        media_type: vars.summary.mediaType,
        tmdb_id: vars.summary.tmdbId,
        recipient_count: vars.recipientIds.length,
        has_message: !!vars.message,
      });
    },
  });

  const nudge = useMutation({
    mutationFn: (vars: { id: string; message: string | null }) =>
      nudgeRecommendation(client, vars.id, vars.message),
    onSuccess: (_result, vars) => {
      invalidate();
      track('recommendation_nudged', { has_message: !!vars.message });
    },
  });

  /** Add to Watchlist. Its caller reports every failure with one alert naming the title,
   *  so neither this nor its inner Track raises the global one (`callerReportsFailures`). */
  const addToList = useMutation({
    meta: callerReportsFailures,
    mutationFn: (item: RecommendationItem) =>
      addToWatchlist({
        // A Media already tracked keeps its Status.
        track: () => add({ summary: mediaSummary(item.rec.media), status: 'plan_to_watch' }),
        markAdded: () => markAdded(client, item.rec.id),
      }),
    // Also after AddedButNotMarked: the Track landed, so the feed is read again.
    onSettled: () => void invalidate(),
  });

  const dismiss = useMutation({
    mutationFn: (recommendationId: string) => dismissRecommendation(client, recommendationId),
    onSuccess: () => {
      invalidate();
      track('recommendation_dismissed');
    },
  });

  /** Not a useMutation: nobody asked for this, so a failure shouldn't raise an alert.
   *  The rows stay unseen and the next visit tries again. */
  const markSeen = useCallback(() => {
    markAllSeen(client).then(invalidate, () => undefined);
  }, [client, invalidate]);

  return { send, nudge, addToList, dismiss, markSeen };
}
