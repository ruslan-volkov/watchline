/**
 * Every query key of the Friends feature, all under `friendKeys.all`, so one
 * invalidation of `all` refreshes every Friends screen, an open Friend's too.
 */
export const friendKeys = {
  all: ['friends'] as const,
  friendships: () => [...friendKeys.all, 'friendships'] as const,
  /** Each Friend's latest Watching title, for the « Regarde … » line of the Friends list.
   *  Keyed by the Friends' ids, which the read doesn't take, so it reloads when they change. */
  activity: (friendIds: readonly string[]) => [...friendKeys.all, 'activity', friendIds] as const,
  /** One Friend's Activity (never their Paused entries), shown on their screen. */
  entries: (friendId: string) => [...friendKeys.all, 'entries', friendId] as const,
  userSearch: (query: string) => [...friendKeys.all, 'user_search', query] as const,
};
