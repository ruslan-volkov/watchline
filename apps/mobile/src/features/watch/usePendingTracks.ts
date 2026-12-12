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
  key: string;
  send: () => Promise<T>;
  onSuccess: (result: T) => void;
  onFailure: (error: unknown) => void;
}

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
