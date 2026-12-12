export const recommendationKeys = {
  all: ['recommendations'] as const,
  feed: () => [...recommendationKeys.all, 'feed'] as const,
};
