/** @jest-environment jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import type { MediaRow, MediaSummary } from '@watchline/domain';
import type { MediaProvider } from '../catalogue/mediaProvider';
import { ClientProvider } from '../clientContext';
import type { Client } from '../createClient';
import { useTrack } from './useTrack';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DUNE: MediaSummary = {
  tmdbId: 438631,
  mediaType: 'movie',
  title: 'Dune',
  posterPath: null,
  releaseDate: null,
};
const duneRow = {
  id: 'media-1',
  tmdb_id: 438631,
  media_type: 'movie',
  synced_at: null,
} as MediaRow;

/**
 * Stands in for Supabase, recording each call in order: the auth session (none until an
 * anonymous sign-in, or `signedIn` from the start), sync-media and track_media. A refused
 * sign-in fails as GoTrue's rate limit does.
 */
function fakeSupabase({ signedIn = false, refuseGuests = false } = {}) {
  const calls: string[] = [];
  let session: object | null = signedIn ? { user: { id: 'u1' } } : null;
  const client = {
    auth: {
      getSession: async () => ({ data: { session }, error: null }),
      signInAnonymously: async (options: { options: { data: { language: string } } }) => {
        calls.push(`guest:${options.options.data.language}`);
        if (refuseGuests) return { data: {}, error: new Error('Request rate limit reached') };
        session = { user: { id: 'guest', is_anonymous: true } };
        return { data: { session }, error: null };
      },
    },
    functions: {
      invoke: async (fn: string) => {
        calls.push(fn);
        const data = {
          mediaId: 'media-1',
          syncedAt: null,
          refreshed: true,
          error: null,
          media: duneRow,
        };
        return { data, error: null };
      },
    },
    rpc: async (fn: string) => {
      calls.push(fn);
      const entry = { id: 'entry-1', media_id: 'media-1', status: 'plan_to_watch' };
      return { data: { entry, marks: [], previous_status: null }, error: null };
    },
  };
  return { client: client as unknown as Client, calls };
}

const roots: Root[] = [];
afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount());
});

const latest: { add?: ReturnType<typeof useTrack>['add'] } = {};

function Probe() {
  latest.add = useTrack('search').add;
  return null;
}

/** Renders useTrack under an app that welcomes Guests or not, with nobody signed in. */
async function renderTrack(client: Client, welcomesGuests: boolean) {
  const children = createElement(Probe);
  const root = createRoot(document.createElement('div'));
  roots.push(root);
  await act(async () =>
    root.render(
      createElement(
        QueryClientProvider,
        { client: new QueryClient() },
        createElement(ClientProvider, {
          client,
          supabaseUrl: 'http://localhost',
          catalogue: {} as MediaProvider,
          track: () => undefined,
          session: null,
          language: 'en',
          welcomesGuests,
          children,
        }),
      ),
    ),
  );
  return (status: 'plan_to_watch') => latest.add?.({ summary: DUNE, status });
}

test('the first Track of someone with no session creates the Guest, then their Watch Entry', async () => {
  const supabase = fakeSupabase();
  const add = await renderTrack(supabase.client, true);

  const change = await act(() => add('plan_to_watch'));

  expect(supabase.calls).toEqual(['guest:en', 'sync-media', 'track_media']);
  expect(change?.entry.id).toBe('entry-1');
});

test('a Track of someone already signed in creates no Guest', async () => {
  const supabase = fakeSupabase({ signedIn: true });
  const add = await renderTrack(supabase.client, true);

  await act(() => add('plan_to_watch'));

  expect(supabase.calls).toEqual(['sync-media', 'track_media']);
});

test('a Track writes nothing when the Guest could not be created', async () => {
  const supabase = fakeSupabase({ refuseGuests: true });
  const add = await renderTrack(supabase.client, true);

  await act(() => expect(add('plan_to_watch')).rejects.toThrow('Request rate limit reached'));

  expect(supabase.calls).toEqual(['guest:en']);
});

test('an app that does not welcome Guests never creates one', async () => {
  const supabase = fakeSupabase();
  const add = await renderTrack(supabase.client, false);

  await act(() => add('plan_to_watch'));

  expect(supabase.calls).toEqual(['sync-media', 'track_media']);
});
