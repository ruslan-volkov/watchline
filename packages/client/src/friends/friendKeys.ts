export const friendKeys = {
  all: ['friends'] as const,
  friendships: () => [...friendKeys.all, 'friendships'] as const,
  /** Each Friend's latest Watching title, for the « Regarde … » line of the Friends list.
   *  Keyed by the Friends' ids, which the read doesn't take, so it reloads when they change. */
  activity: (friendIds: readonly string[]) => [...friendKeys.activityAny(), friendIds] as const,
  activityAny: () => [...friendKeys.all, 'activity'] as const,
  entries: (friendId: string) => [...friendKeys.entriesAny(), friendId] as const,
  entriesAny: () => [...friendKeys.all, 'entries'] as const,
  blocked: () => [...friendKeys.all, 'blocked'] as const,
  userSearch: (query: string) => [...friendKeys.all, 'user_search', query] as const,
};
