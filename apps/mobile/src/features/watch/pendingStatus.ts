import type { WatchStatus } from '@watchline/domain';

export type PendingStatus = { status: WatchStatus; phase: 'sent' | 'confirmed' } | null;

export interface SegmentState {
  selected: boolean;
  pending: boolean;
  disabled: boolean;
}

export const noPendingStatus: PendingStatus = null;

export function statusStarted(status: WatchStatus): PendingStatus {
  return { status, phase: 'sent' };
}

export function statusConfirmed(pending: PendingStatus, status: WatchStatus): PendingStatus {
  if (pending?.status !== status) return pending;
  return { status, phase: 'confirmed' };
}

export function withoutShown(
  pending: PendingStatus,
  listStatus: WatchStatus | null,
): PendingStatus {
  return pending?.phase === 'confirmed' && pending.status === listStatus
    ? noPendingStatus
    : pending;
}

export function segmentState(
  pending: PendingStatus,
  segment: WatchStatus,
  listStatus: WatchStatus | null,
): SegmentState {
  const sent = pending?.phase === 'sent';
  const shown = pending?.phase === 'confirmed' ? pending.status : listStatus;
  return {
    selected: shown === segment,
    pending: sent && pending.status === segment,
    disabled: sent && pending.status !== segment,
  };
}
