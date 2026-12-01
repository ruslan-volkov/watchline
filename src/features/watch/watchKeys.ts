/**
 * Every query key for the signed-in user's watch data, all under
 * `watchKeys.all`, so one invalidation of `all` refreshes every screen that
 * shows Watch Entries or Progress.
 */
export const watchKeys = {
  all: ['watch'] as const,
  /** The signed-in user's Watch Entries, with their Media. */
  entries: () => [...watchKeys.all, 'entries'] as const,
  /** Every Episode Marked in one Watch Entry. */
  progress: (entryId: string) => [...watchKeys.all, 'progress', entryId] as const,
  /** Every Episode Marked across several Watch Entries at once. */
  progressAll: (entryIds: readonly string[]) =>
    [...watchKeys.all, 'progress_all', entryIds] as const,
};
