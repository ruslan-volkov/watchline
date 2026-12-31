/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import type { MediaRow, MediaSummary } from '@watchline/domain';
import { type MediaProvider, ClientProvider, type Client, useTrack } from '@watchline/client';
import { guestRefused, languageAsked, sessionOf } from '../auth/fakeSession';
import { newClientInEachTest } from '../fakeClient';
import { answerWith } from '../fakeSupabase';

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

const newClient = newClientInEachTest();

const synced = {
  mediaId: 'media-1',
  syncedAt: null,
  refreshed: true,
  error: null,
  media: duneRow,
};
const trackedDune = {
  entry: { id: 'entry-1', media_id: 'media-1', status: 'plan_to_watch' },
  marks: [],
  previous_status: null,
};

function fakeSupabase({ signedIn = false, refuseGuests = false } = {}) {
  const calls: string[] = [];
  answerWith(({ method, path, body }) => {
    switch (`${method} ${path}`) {
      case 'POST /auth/v1/signup':
        calls.push(`guest:${languageAsked(body)}`);
        return refuseGuests ? guestRefused : { body: sessionOf('guest', { is_anonymous: true }) };
      case 'POST /functions/v1/sync-media':
        calls.push('sync-media');
        return { body: synced };
      case 'POST /rest/v1/rpc/track_media':
        calls.push('track_media');
        return { body: trackedDune };
      default:
        throw new Error(`Unexpected request ${method} ${path}`);
    }
  });
  return { client: newClient(signedIn ? sessionOf('u1') : null), calls };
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
