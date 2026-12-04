import type { WatchStatus } from '@/media/types';

/** What each watch status reads as in the app. Copy, not a design value, so it stays out of
 *  `@watchline/tokens`. */
export const statusLabels: Record<WatchStatus, string> = {
  plan_to_watch: 'À voir',
  watching: 'En cours',
  completed: 'Vu',
  dropped: 'Abandonné',
};
