import { QueryClient } from '@tanstack/react-query';
import { persistQueryClientRestore, persistQueryClientSave } from '@tanstack/react-query-persist-client';

import { queryPersistOptions } from './queryPersist';

const key = ['some', 'query'];
const clients: QueryClient[] = [];

function clientWithSavedQuery() {
  const qc = new QueryClient();
  clients.push(qc);
  qc.setQueryData(key, 'saved');
  return qc;
}

function emptyClient() {
  const qc = new QueryClient();
  clients.push(qc);
  return qc;
}

// Drops cached queries and their garbage-collection timers, which would
// otherwise keep Jest running.
afterEach(() => {
  for (const qc of clients.splice(0)) qc.clear();
});

describe('the saved query cache', () => {
  it('comes back on the next launch of the same version', async () => {
    await persistQueryClientSave({ queryClient: clientWithSavedQuery(), ...queryPersistOptions });

    const next = emptyClient();
    await persistQueryClientRestore({ queryClient: next, ...queryPersistOptions });

    expect(next.getQueryData(key)).toBe('saved');
  });

  it('is dropped, not restored, when it was saved before cache versions existed', async () => {
    // TanStack's default buster: what every build before CACHE_VERSION saved under.
    await persistQueryClientSave({
      queryClient: clientWithSavedQuery(),
      ...queryPersistOptions,
      buster: '',
    });

    const next = emptyClient();
    await persistQueryClientRestore({ queryClient: next, ...queryPersistOptions });

    expect(next.getQueryData(key)).toBeUndefined();
  });
});
