import type { QueryKey } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

export function usePullRefresh(keys: QueryKey[]) {
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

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
