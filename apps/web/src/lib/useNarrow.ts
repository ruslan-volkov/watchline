import { useCallback, useSyncExternalStore } from 'react';

const query = (below: number) =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(`(max-width: ${below - 1}px)`)
    : null;

export function useNarrow(below = 640): boolean {
  const subscribe = useCallback(
    (listener: () => void) => {
      const list = query(below);
      list?.addEventListener('change', listener);
      return () => list?.removeEventListener('change', listener);
    },
    [below],
  );
  return useSyncExternalStore(
    subscribe,
    () => query(below)?.matches ?? false,
    () => false,
  );
}
