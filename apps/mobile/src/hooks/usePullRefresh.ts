import type { QueryKey } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Pull-to-refresh helper: refetches the given query keys and tracks the spinner
 * state for a RefreshControl. Keys are matched by prefix, like invalidateQueries.
 */
export function usePullRefresh(keys: QueryKey[]) {
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  // Callers pass a fresh array literal each render. Reading the keys through a
  // ref refetches the current ones while keeping onRefresh's identity stable.
  const keysRef = useRef(keys);
  useEffect(() => {
    keysRef.current = keys;
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all(keysRef.current.map((key) => qc.refetchQueries({ queryKey: key })));
    } finally {
      setRefreshing(false);
    }
  }, [qc]);

  return { refreshing, onRefresh };
}
