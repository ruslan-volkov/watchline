import type { WatchStatus } from '@watchline/domain';
import { useCallback, useEffect, useRef, useState } from 'react';

import {
  noPendingStatus,
  segmentState,
  statusConfirmed,
  statusStarted,
  withoutShown,
} from './pendingStatus';

interface StatusChange<T> {
  status: WatchStatus;
  send: () => Promise<T>;
  /** Runs only while the screen is still mounted: leaving it makes success silent. */
  onSuccess: (result: T) => void;
  /** Runs even after the screen has unmounted, so a failure always reaches the user. */
  onFailure: (error: unknown) => void;
}

/**
 * The Status change by hand a screen has sent, shown on the segment that was tapped
 * (`stateOf`). One at a time: while it is sent, a second change is ignored. `listStatus` is
 * the Status the entries list holds for the Media, or null when it isn't Tracked.
 */
export function usePendingStatus(listStatus: WatchStatus | null) {
  const [pending, setPending] = useState(noPendingStatus);
  const sending = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const next = withoutShown(pending, listStatus);
    if (next !== pending) setPending(next);
  }, [pending, listStatus]);

  const run = useCallback(async <T>({ status, send, onSuccess, onFailure }: StatusChange<T>) => {
    // A ref, not the state: two taps in one frame both see the state before either.
    if (sending.current) return;
    sending.current = true;
    setPending(statusStarted(status));
    let result: T;
    try {
      result = await send();
    } catch (e) {
      setPending(noPendingStatus);
      onFailure(e);
      return;
    } finally {
      sending.current = false;
    }
    setPending((p) => statusConfirmed(p, status));
    if (mounted.current) onSuccess(result);
  }, []);

  const stateOf = (segment: WatchStatus) => segmentState(pending, segment, listStatus);

  return { run, stateOf };
}
