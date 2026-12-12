export const friendKeys = {
  all: ['friends'] as const,
  friendships: () => [...friendKeys.all, 'friendships'] as const,
  /** Each Friend's latest Watching title, for the « Regarde … » line of the Friends list.
   *  Keyed by the Friends' ids, which the read doesn't take, so it reloads when they change. */
  activity: (friendIds: readonly string[]) => [...friendKeys.all, 'activity', friendIds] as const,
  entries: (friendId: string) => [...friendKeys.all, 'entries', friendId] as const,
  userSearch: (query: string) => [...friendKeys.all, 'user_search', query] as const,
};
