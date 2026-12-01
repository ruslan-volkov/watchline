/** Every query key for Recommendations, under `recommendationKeys.all`. */
export const recommendationKeys = {
  all: ['recommendations'] as const,
  /** The feed of sent and received Recommendations. */
  feed: () => [...recommendationKeys.all, 'feed'] as const,
};
