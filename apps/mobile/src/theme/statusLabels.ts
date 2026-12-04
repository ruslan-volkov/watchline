import type { WatchStatus } from '@watchline/domain';

/** What each watch status reads as in the app. */
export const statusLabels: Record<WatchStatus, string> = {
  plan_to_watch: 'À voir',
  watching: 'En cours',
  completed: 'Vu',
  dropped: 'Abandonné',
};
