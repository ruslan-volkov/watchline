import type { WatchStatus } from '@watchline/domain';

/**
 * The Status change by hand a screen has sent and not yet shown. It is `sent` until the
 * server answers, then `confirmed` until the entries list holds the Watch Entry at that
 * Status, so the selected segment never moves back to the old Status in between.
 */
export type PendingStatus = { status: WatchStatus; phase: 'sent' | 'confirmed' } | null;

/** What one Status segment shows. */
export interface SegmentState {
  /** The Status the server has confirmed. */
  selected: boolean;
  /** The segment tapped for the change that is being sent: it shows a spinner. */
  pending: boolean;
  /** Another change is being sent: this segment can't start a contradictory one. */
  disabled: boolean;
}

export const noPendingStatus: PendingStatus = null;

export function statusStarted(status: WatchStatus): PendingStatus {
  return { status, phase: 'sent' };
}

/** The server returned the Status: it shows from now on. Ignored if that change is no longer pending. */
export function statusConfirmed(pending: PendingStatus, status: WatchStatus): PendingStatus {
  if (pending?.status !== status) return pending;
  return { status, phase: 'confirmed' };
}

/** Forgets a confirmed change once the entries list holds its Status. The same value otherwise. */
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
