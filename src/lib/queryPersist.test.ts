import { QueryClient } from '@tanstack/react-query';
import {
  persistQueryClientRestore,
  persistQueryClientSave,
} from '@tanstack/react-query-persist-client';

import { queryPersistOptions } from './queryPersist';

// The persist client ships its own copy of query-core, whose QueryClient type
// differs from react-query's only in its private fields. The object is the same.
type PersistedClient = Parameters<typeof persistQueryClientSave>[0]['queryClient'];

const key = ['some', 'query'];
const clients: QueryClient[] = [];

function newClient() {
  const qc = new QueryClient();
  clients.push(qc);
  return qc;
}

function clientWithSavedQuery() {
  const qc = newClient();
  qc.setQueryData(key, 'saved');
  return qc as unknown as PersistedClient;
}

async function nextLaunch() {
  const qc = newClient();
  await persistQueryClientRestore({
    queryClient: qc as unknown as PersistedClient,
    ...queryPersistOptions,
  });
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

    const next = await nextLaunch();

    expect(next.getQueryData(key)).toBe('saved');
  });

  it('is dropped, not restored, when it was saved before cache versions existed', async () => {
    // TanStack's default buster: what every build before CACHE_VERSION saved under.
    await persistQueryClientSave({
      queryClient: clientWithSavedQuery(),
      ...queryPersistOptions,
      buster: '',
    });

    const next = await nextLaunch();

    expect(next.getQueryData(key)).toBeUndefined();
  });
});
