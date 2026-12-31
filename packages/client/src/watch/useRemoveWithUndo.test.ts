/** @jest-environment @stryker-mutator/jest-runner/jest-env/jsdom */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';

import {
  type Track,
  ClientProvider,
  type Client,
  type MediaProvider,
  type HeldRemove,
  useRemoveWithUndo,
  useTimelineItems,
  useMedia,
  useTrack,
  useWatchEntries,
} from '@watchline/client';
import type { MediaRow, TimelineItem, WatchEntryRow, WatchStatus } from '@watchline/domain';

const USER = 'user-1';

type StoredEntry = WatchEntryRow & {
  media: MediaRow;
  watch_entry_notes: { notes: string | null } | null;
};

const media = (id: string, title: string): MediaRow =>
  ({ id, tmdb_id: Number(id.replace(/\D/g, '')), media_type: 'movie', title }) as MediaRow;

const storedEntry = (mediaId: string, title: string): StoredEntry => ({
  id: `entry-${mediaId}`,
  user_id: USER,
  media_id: mediaId,
  status: 'completed',
  rating: 4,
  paused: false,
  started_at: '2026-01-02',
  finished_at: '2026-02-03',
  created_at: '2026-01-02T10:00:00Z',
  updated_at: '2026-02-03T10:00:00Z',
  last_activity_at: '2026-02-03T10:00:00Z',
  media: media(mediaId, title),
  watch_entry_notes: { notes: 'Une fin parfaite' },
});

function fakeSupabase(entries: StoredEntry[]) {
  const db = { entries: [...entries], failRemove: false };
  const rpcs: { fn: string; args: Record<string, unknown> }[] = [];
  const timelineRow = (e: StoredEntry) => ({
    entry_id: e.id,
    media_id: e.media_id,
    tmdb_id: e.media.tmdb_id,
    media_type: e.media.media_type,
    title: e.media.title,
    poster_path: null,
    backdrop_path: null,
    kind: 'release',
    date: null,
    season_number: null,
    episode_number: null,
    episode_title: null,
  });
  const write = async (fn: string, args: Record<string, unknown>) => {
    if (fn === 'remove_entry') {
      if (db.failRemove) return { data: null, error: { message: 'refused', code: 'P0001' } };
      db.entries = db.entries.filter((e) => e.media_id !== args.p_media_id);
      return { data: null, error: null };
    }
    if (fn === 'set_status') {
      const entry = db.entries.find((e) => e.media_id === args.p_media_id) as StoredEntry;
      const previous = entry.status;
      entry.status = args.p_status as WatchStatus;
      const { media: _m, watch_entry_notes: _n, ...row } = entry;
      return { data: { entry: row, marks: [], previous_status: previous }, error: null };
    }
    throw new Error(`unexpected rpc ${fn}`);
  };
  const copyRow = (tmdbId: number) => {
    const found = db.entries.find((e) => e.media.tmdb_id === tmdbId);
    return found
      ? {
          ...found.media,
          title_en: null,
          run: null,
          synced_at: '2999-01-01T00:00:00Z',
          seasons: [],
        }
      : null;
  };
  const watchEntries = () => ({
    select: () => ({
      eq: () => ({
        order: () => ({
          range: async (from: number, to: number) => ({
            data: db.entries.slice(from, to + 1).map((e) => ({ ...e })),
            error: null,
          }),
        }),
      }),
    }),
  });
  const mediaCopy = () => ({
    select: () => ({
      eq: (_column: string, tmdbId: number) => ({
        eq: () => ({ maybeSingle: async () => ({ data: copyRow(tmdbId), error: null }) }),
      }),
    }),
  });
  const noMarks = () => ({
    select: () => ({
      eq: () => ({ order: () => ({ range: async () => ({ data: [], error: null }) }) }),
    }),
  });
  const client = {
    from: (table: string) =>
      table === 'media' ? mediaCopy() : table === 'episode_progress' ? noMarks() : watchEntries(),
    rpc: (fn: string, args: Record<string, unknown> = {}) => {
      rpcs.push({ fn, args });
      if (fn === 'timeline_items') {
        return {
          order: () => ({
            range: async (from: number, to: number) => ({
              data: db.entries.slice(from, to + 1).map(timelineRow),
              error: null,
            }),
          }),
        };
      }
      return write(fn, args);
    },
  };
  const removes = () => rpcs.filter((r) => r.fn === 'remove_entry').map((r) => r.args.p_media_id);
  return { client: client as unknown as Client, db, removes };
}

function useSearchScreen() {
  return {
    entries: useWatchEntries().data,
    timeline: useTimelineItems().data,
    removeWithUndo: useRemoveWithUndo('search'),
    track: useTrack('search'),
    dunePage: useMedia({ mediaType: 'movie', tmdbId: 1 }),
  };
}

type Screen = ReturnType<typeof useSearchScreen>;

function Probe({ onRender }: { onRender: (screen: Screen) => void }) {
  onRender(useSearchScreen());
  return null;
}

const roots: Root[] = [];

async function renderSearch(entries: StoredEntry[]) {
  const supabase = fakeSupabase(entries);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tracked: string[] = [];
  const sent: unknown[][] = [];
  const latest: { current: Screen } = { current: undefined as unknown as Screen };
  const onRender = (screen: Screen) => {
    latest.current = screen;
  };
  const wrapper = (children: ReactNode) =>
    createElement(
      QueryClientProvider,
      { client: qc },
      createElement(ClientProvider, {
        client: supabase.client,
        supabaseUrl: 'http://localhost',
        catalogue: {} as MediaProvider,
        track: ((event: string, props?: unknown) => {
          tracked.push(event);
          sent.push(props === undefined ? [event] : [event, props]);
        }) as Track,
        session: { userId: USER, timeZone: null },
        language: 'fr',
        children,
      }),
    );
  const root = createRoot(document.createElement('div'));
  roots.push(root);
  await act(async () => root.render(wrapper(createElement(Probe, { onRender }))));
  await settle();
  const remove = async (mediaId: string) => {
    let held: HeldRemove | undefined;
    await act(async () => {
      held = latest.current.removeWithUndo(mediaId);
    });
    return held as HeldRemove;
  };
  return {
    ...supabase,
    remove,
    tracked,
    sent,
    screen: () => latest.current,
    unmount: async () => {
      roots.splice(roots.indexOf(root), 1);
      await act(async () => root.unmount());
    },
  };
}

async function settle() {
  for (let i = 0; i < 5; i += 1) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }
}

const mediaIds = (screen: Screen) => ({
  entries: screen.entries?.map((e) => e.media_id),
  timeline: screen.timeline?.map((item: TimelineItem) => item.mediaId),
});

afterEach(async () => {
  for (const root of roots.splice(0)) await act(async () => root.unmount());
});

const DUNE = storedEntry('media-1', 'Dune');
const HEAT = storedEntry('media-2', 'Heat');

test('Remove hides the Watch Entry from every list at once, without sending it', async () => {
  const app = await renderSearch([DUNE, HEAT]);

  await app.remove('media-1');
  await settle();

  expect(mediaIds(app.screen())).toEqual({ entries: ['media-2'], timeline: ['media-2'] });
  expect(app.removes()).toEqual([]);
});

test('the Remove is sent once the toast closes, and the entry stays gone', async () => {
  const app = await renderSearch([DUNE, HEAT]);

  const held = await app.remove('media-1');
  await act(async () => held.toastClosed());
  await settle();

  expect(app.removes()).toEqual(['media-1']);
  expect(app.db.entries.map((e) => e.media_id)).toEqual(['media-2']);
  expect(mediaIds(app.screen())).toEqual({ entries: ['media-2'], timeline: ['media-2'] });
  expect(app.sent).toEqual([['entry_removed', { source: 'search' }]]);
});

test('Undo brings the Watch Entry back unchanged, and the Remove is never sent', async () => {
  const app = await renderSearch([DUNE, HEAT]);
  const before = app.screen().entries?.find((e) => e.media_id === 'media-1');

  const held = await app.remove('media-1');
  await act(async () => held.undo());
  await act(async () => held.toastClosed());
  await settle();

  expect(app.removes()).toEqual([]);
  expect(app.tracked).not.toContain('entry_removed');
  const after = app.screen().entries?.find((e) => e.media_id === 'media-1');
  expect(after).toEqual({
    ...before,
    status: 'completed',
    rating: 4,
    notes: 'Une fin parfaite',
    started_at: '2026-01-02',
    finished_at: '2026-02-03',
  });
  expect(mediaIds(app.screen()).timeline).toEqual(['media-1', 'media-2']);
});

test('a second Remove while the toast still shows sends the first one straight away', async () => {
  const app = await renderSearch([DUNE, HEAT]);

  const first = await app.remove('media-1');
  const second = await app.remove('media-2');
  await settle();

  expect(app.removes()).toEqual(['media-1']);
  expect(mediaIds(app.screen())).toEqual({ entries: [], timeline: [] });

  await act(async () => first.toastClosed());
  await act(async () => second.undo());
  await settle();

  expect(app.removes()).toEqual(['media-1']);
  expect(mediaIds(app.screen())).toEqual({ entries: ['media-2'], timeline: ['media-2'] });
});

test('a Remove the database refuses shows the Watch Entry again', async () => {
  const app = await renderSearch([DUNE, HEAT]);
  app.db.failRemove = true;

  const held = await app.remove('media-1');
  await act(async () => held.toastClosed());
  await settle();

  expect(app.removes()).toEqual(['media-1']);
  expect(mediaIds(app.screen()).entries).toEqual(['media-1', 'media-2']);
  expect(app.tracked).not.toContain('entry_removed');
});

test('setting a Status on the Media while its toast shows cancels the Remove', async () => {
  const app = await renderSearch([DUNE, HEAT]);

  const held = await app.remove('media-1');
  await act(async () => {
    await app.screen().track.setStatus({ mediaId: 'media-1', status: 'watching' });
  });
  await act(async () => held.toastClosed());
  await settle();

  expect(app.removes()).toEqual([]);
  expect(app.screen().entries?.find((e) => e.media_id === 'media-1')?.status).toBe('watching');
});

test('a Status set on the Media while its toast shows closes that toast', async () => {
  const app = await renderSearch([DUNE, HEAT]);
  const closeToast = jest.fn();

  const held = await app.remove('media-1');
  held.whenCancelled(closeToast);
  await act(async () => {
    await app.screen().track.setStatus({ mediaId: 'media-2', status: 'watching' });
  });
  expect(closeToast).not.toHaveBeenCalled();
  await act(async () => {
    await app.screen().track.setStatus({ mediaId: 'media-1', status: 'watching' });
  });

  expect(closeToast).toHaveBeenCalledTimes(1);
});

test('Undo leaves closing the toast to the toast itself', async () => {
  const app = await renderSearch([DUNE, HEAT]);
  const closeToast = jest.fn();

  const held = await app.remove('media-1');
  held.whenCancelled(closeToast);
  await act(async () => held.undo());
  await act(async () => {
    await app.screen().track.setStatus({ mediaId: 'media-1', status: 'watching' });
  });

  expect(closeToast).not.toHaveBeenCalled();
});

test('the toast of an earlier Remove of the Media leaves a later one held', async () => {
  const app = await renderSearch([DUNE, HEAT]);

  const earlier = await app.remove('media-1');
  await act(async () => {
    await app.screen().track.setStatus({ mediaId: 'media-1', status: 'watching' });
  });
  const later = await app.remove('media-1');
  await act(async () => earlier.toastClosed());
  await settle();

  expect(app.removes()).toEqual([]);

  await act(async () => later.undo());
  await settle();

  expect(app.removes()).toEqual([]);
  expect(app.screen().entries?.find((e) => e.media_id === 'media-1')?.status).toBe('watching');
});

test('a Remove waits for its toast even once the hook that held it has unmounted', async () => {
  const app = await renderSearch([DUNE, HEAT]);

  const held = await app.remove('media-1');
  await app.unmount();
  await settle();

  expect(app.removes()).toEqual([]);

  await act(async () => held.toastClosed());
  await settle();

  expect(app.removes()).toEqual(['media-1']);
});

test('a Remove from the Media page shows it untracked, and is sent once when its toast closes', async () => {
  const app = await renderSearch([DUNE, HEAT]);
  expect(app.screen().dunePage.entry?.media_id).toBe('media-1');

  let held: HeldRemove | null = null;
  await act(async () => {
    held = app.screen().dunePage.removeWithUndo();
  });
  await settle();

  expect(app.screen().dunePage.entry).toBeNull();
  expect(app.removes()).toEqual([]);

  await act(async () => held?.toastClosed());
  await act(async () => held?.toastClosed());
  await settle();

  expect(app.removes()).toEqual(['media-1']);
  expect(app.screen().dunePage.entry).toBeNull();
});

test('Undo of a Remove from the Media page brings its entry back, with its Rating and notes', async () => {
  const app = await renderSearch([DUNE, HEAT]);

  let held: HeldRemove | null = null;
  await act(async () => {
    held = app.screen().dunePage.removeWithUndo();
  });
  await act(async () => held?.undo());
  await act(async () => held?.toastClosed());
  await settle();

  expect(app.removes()).toEqual([]);
  expect(app.screen().dunePage.entry).toMatchObject({
    media_id: 'media-1',
    rating: 4,
    notes: 'Une fin parfaite',
  });
});

test('a Status set on the Media page while its Remove is held cancels the Remove', async () => {
  const app = await renderSearch([DUNE, HEAT]);
  const closeToast = jest.fn();

  let held: HeldRemove | null = null;
  await act(async () => {
    held = app.screen().dunePage.removeWithUndo();
    held?.whenCancelled(closeToast);
  });
  await act(async () => {
    await app.screen().dunePage.setStatus('watching');
  });
  await act(async () => held?.toastClosed());
  await settle();

  expect(closeToast).toHaveBeenCalledTimes(1);
  expect(app.removes()).toEqual([]);
  expect(app.screen().dunePage.entry?.status).toBe('watching');
});
