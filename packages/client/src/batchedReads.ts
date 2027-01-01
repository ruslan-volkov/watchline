interface Waiting<K, V> {
  key: K;
  resolve: (value: V) => void;
  reject: (error: unknown) => void;
}

export function batchedReads<K, V>(
  readAll: (keys: K[]) => Promise<ReadonlyMap<K, V>>,
  missing: V,
): (key: K) => Promise<V> {
  let waiting: Waiting<K, V>[] = [];

  const flush = () => {
    const taken = waiting;
    waiting = [];
    readAll([...new Set(taken.map((w) => w.key))]).then(
      (found) => {
        for (const w of taken) w.resolve(found.get(w.key) ?? missing);
      },
      (error: unknown) => {
        for (const w of taken) w.reject(error);
      },
    );
  };

  return (key) =>
    new Promise<V>((resolve, reject) => {
      waiting.push({ key, resolve, reject });
      if (waiting.length === 1) queueMicrotask(flush);
    });
}
