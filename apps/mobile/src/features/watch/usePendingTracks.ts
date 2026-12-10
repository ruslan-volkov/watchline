import { useCallback, useEffect, useRef, useState } from 'react';

import {
  noPendingTracks,
  rowState,
  type TrackedKeys,
  trackConfirmed,
  trackFailed,
  trackStarted,
  withoutShown,
} from './pendingTracks';

interface PendingTrack<T> {
  /** The result row's key, as `tracked` holds it. */
  key: string;
  send: () => Promise<T>;
  /** Runs only while the screen is still mounted: leaving it makes success silent. */
  onSuccess: (result: T) => void;
  /** Runs even after the screen has unmounted, so a failure always reaches the user. */
  onFailure: (error: unknown) => void;
}

/**
 * The Tracks a screen has sent, shown in place on the row that was tapped (`stateOf`).
 * Several run at once; a Track keeps running when the screen unmounts.
 */
export function usePendingTracks(tracked: TrackedKeys) {
  const [pending, setPending] = useState(noPendingTracks);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    const next = withoutShown(pending, tracked);
    if (next !== pending) setPending(next);
  }, [pending, tracked]);

  const run = useCallback(async <T>({ key, send, onSuccess, onFailure }: PendingTrack<T>) => {
    setPending((p) => trackStarted(p, key));
    let result: T;
    try {
      result = await send();
    } catch (e) {
      setPending((p) => trackFailed(p, key));
      onFailure(e);
      return;
    }
    setPending((p) => trackConfirmed(p, key));
    if (mounted.current) onSuccess(result);
  }, []);

  const stateOf = (key: string) => rowState(pending, key, tracked);

  return { run, stateOf };
}
