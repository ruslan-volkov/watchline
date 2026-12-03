import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { syncMedia } from '@/features/media/syncMedia';
import { useTrack } from '@/features/watch/useTrack';
import { useAnalytics, useClient } from '@/lib/clientContext';
import type { MediaSummary } from '@/media/types';
import {
  dismissRecommendation,
  markAdded,
  markAllSeen,
  nudgeRecommendation,
  sendRecommendation,
} from './api';
import { mediaSummary, type RecommendationItem } from './feed';
import { recommendationKeys } from './recommendationKeys';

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

  const addToList = useMutation({
    mutationFn: async (item: RecommendationItem) => {
      // A Media already tracked keeps its Status.
      await add({ summary: mediaSummary(item.rec.media), status: 'plan_to_watch' });
      await markAdded(client, item.rec.id);
    },
    onSuccess: invalidate,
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
