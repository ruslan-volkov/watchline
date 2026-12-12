import type { MediaType } from '@watchline/domain';

export const watchKeys = {
  all: ['watch'] as const,
  copies: () => [...watchKeys.all, 'media'] as const,
  media: (mediaType: MediaType, tmdbId: number) =>
    [...watchKeys.copies(), mediaType, tmdbId] as const,
  entries: () => [...watchKeys.all, 'entries'] as const,
  timeline: () => [...watchKeys.all, 'timeline'] as const,
  progress: (entryId: string) => [...watchKeys.all, 'progress', entryId] as const,
  progressAll: (entryIds: readonly string[]) => [...watchKeys.progressAllAny(), entryIds] as const,
  progressAllAny: () => [...watchKeys.all, 'progress_all'] as const,
};
