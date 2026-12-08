import type { MediaType } from '@watchline/domain';

/**
 * Every query key for the signed-in user's watch data, all under
 * `watchKeys.all`, so one invalidation of `all` refreshes every screen that
 * shows Watch Entries or Progress.
 */
export const watchKeys = {
  all: ['watch'] as const,
  /** Prefix of every Media's Catalogue copy, whatever the Media. */
  copies: () => [...watchKeys.all, 'media'] as const,
  /** One Media's Catalogue copy: its Media row and, for a Series, Seasons and Episodes. */
  media: (mediaType: MediaType, tmdbId: number) =>
    [...watchKeys.copies(), mediaType, tmdbId] as const,
  /** The signed-in user's Watch Entries, with their Media. */
  entries: () => [...watchKeys.all, 'entries'] as const,
  /** What's coming up for the signed-in user: timeline_items() (0034). */
  timeline: () => [...watchKeys.all, 'timeline'] as const,
  /** Every Episode Marked in one Watch Entry. */
  progress: (entryId: string) => [...watchKeys.all, 'progress', entryId] as const,
  /** Every Episode Marked across several Watch Entries at once. */
  progressAll: (entryIds: readonly string[]) => [...watchKeys.progressAllAny(), entryIds] as const,
  /** Prefix of every `progressAll` key, whatever the entries. */
  progressAllAny: () => [...watchKeys.all, 'progress_all'] as const,
};
