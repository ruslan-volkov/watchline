/**
 * Every query key of the Friends feature, all under `friendKeys.all`, so one
 * invalidation of `all` refreshes every Friends screen, an open Friend's too.
 */
export const friendKeys = {
  all: ['friends'] as const,
  friendships: () => [...friendKeys.all, 'friendships'] as const,
  activity: (friendIds: readonly string[]) => [...friendKeys.all, 'activity', friendIds] as const,
  /** One Friend's Activity, shown on their screen. */
  activityOf: (friendId: string) => [...friendKeys.all, 'activity_of', friendId] as const,
  userSearch: (query: string) => [...friendKeys.all, 'user_search', query] as const,
};
