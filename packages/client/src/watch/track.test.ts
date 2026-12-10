import type { EntryWithMedia, MediaRow, WatchEntryRow } from '@watchline/domain';

import type { MediaSync } from '../media/syncMedia';
import { copyFreshnessFor, needsBackgroundRefresh, withEntry } from './track';

const now = new Date('2026-12-09T12:00:00Z');

const comete: MediaRow = {
  id: 'media-1',
  tmdb_id: 100002,
  media_type: 'movie',
  title: 'Comète',
  title_en: 'Comet',
  original_title: 'Comète',
  overview: null,
  overview_en: null,
  poster_path: null,
  backdrop_path: null,
  release_date: '2026-12-02',
  run: null,
  created_at: '2026-01-01T00:00:00Z',
  synced_at: '2026-12-09T08:00:00Z',
  sync_error: null,
  sync_failed_at: null,
};

/** What sync-media answered about a copy synced at `syncedAt`. */
const sync = (syncedAt: string | null, answer: Partial<MediaSync> = {}): MediaSync => ({
  mediaId: comete.id,
  syncedAt,
  refreshed: false,
  error: null,
  media: { ...comete, synced_at: syncedAt },
  ...answer,
});

describe('copyFreshnessFor', () => {
  it.each(['plan_to_watch', 'watching'] as const)(
    'a Track as %s asks for any existing copy',
    (status) => {
      expect(copyFreshnessFor(status)).toEqual({ anyCopy: true });
    },
  );

  it('a Track as Completed asks for a copy no older than a day, so every Aired Episode is Marked', () => {
    expect(copyFreshnessFor('completed')).toEqual({ maxAgeHours: 24 });
  });
});

describe('needsBackgroundRefresh', () => {
  it('refreshes a copy days old in the background', () => {
    expect(needsBackgroundRefresh(sync('2026-12-05T12:00:00Z'), now)).toBe(true);
  });

  it('refreshes a copy just over a day old', () => {
    expect(needsBackgroundRefresh(sync('2026-12-08T11:59:00Z'), now)).toBe(true);
  });

  it('refreshes a copy that was never synced', () => {
    expect(needsBackgroundRefresh(sync(null), now)).toBe(true);
  });

  it('leaves a copy younger than a day as it is', () => {
    expect(needsBackgroundRefresh(sync('2026-12-08T12:01:00Z'), now)).toBe(false);
  });

  it('leaves a copy sync-media has just refreshed', () => {
    expect(needsBackgroundRefresh(sync(now.toISOString(), { refreshed: true }), now)).toBe(false);
  });

  it('does not ask the Catalogue again right after it failed to refresh the copy', () => {
    expect(
      needsBackgroundRefresh(sync('2026-12-05T12:00:00Z', { error: 'unavailable' }), now),
    ).toBe(false);
  });
});

describe('withEntry', () => {
  const bureau: MediaRow = { ...comete, id: 'media-2', tmdb_id: 200001, media_type: 'tv' };
  const atlas: MediaRow = { ...comete, id: 'media-3', tmdb_id: 100003 };

  /** A Watch Entry as the server returns it, last updated at `updatedAt`. */
  const entry = (id: string, media: MediaRow, updatedAt: string): WatchEntryRow => ({
    id,
    user_id: 'user-1',
    media_id: media.id,
    status: 'plan_to_watch',
    rating: null,
    snoozed: false,
    started_at: null,
    finished_at: null,
    created_at: updatedAt,
    updated_at: updatedAt,
    last_activity_at: updatedAt,
  });

  /** A Watch Entry as the entries list holds it, with its Media and notes. */
  const listed = (row: WatchEntryRow, media: MediaRow, notes: string | null = null) =>
    ({ ...row, media, notes }) satisfies EntryWithMedia;

  const older = listed(entry('entry-2', bureau, '2026-12-01T00:00:00Z'), bureau, 'Saison 2 ?');
  const oldest = listed(entry('entry-3', atlas, '2026-11-01T00:00:00Z'), atlas);

  it('puts a new Watch Entry at the top of the list, with its Media and no notes', () => {
    const tracked = entry('entry-1', comete, '2026-12-09T12:00:00Z');

    expect(withEntry([older, oldest], tracked, comete)).toEqual([
      { ...tracked, media: comete, notes: null },
      older,
      oldest,
    ]);
  });

  it('starts an empty list with the new Watch Entry', () => {
    const tracked = entry('entry-1', comete, '2026-12-09T12:00:00Z');

    expect(withEntry([], tracked, comete)).toEqual([{ ...tracked, media: comete, notes: null }]);
  });

  it('replaces a Watch Entry already in the list, keeping its notes, and moves it to the top', () => {
    const changed = {
      ...entry('entry-2', bureau, '2026-12-09T12:00:00Z'),
      status: 'watching' as const,
    };

    expect(withEntry([oldest, older], changed, bureau)).toEqual([
      { ...changed, media: bureau, notes: 'Saison 2 ?' },
      oldest,
    ]);
  });

  it('keeps the Media the list holds when the caller has no Media row', () => {
    const changed = {
      ...entry('entry-2', bureau, '2026-12-09T12:00:00Z'),
      status: 'dropped' as const,
    };

    expect(withEntry([older], changed, undefined)).toEqual([
      { ...changed, media: bureau, notes: 'Saison 2 ?' },
    ]);
  });

  it('takes the newer copy of the Media when the caller has one', () => {
    const changed = entry('entry-2', bureau, '2026-12-09T12:00:00Z');
    const renamed = { ...bureau, title: 'Bureau 15' };

    expect(withEntry([older], changed, renamed)).toEqual([
      { ...changed, media: renamed, notes: 'Saison 2 ?' },
    ]);
  });

  it('keeps the list ordered by most recently updated, whatever moved', () => {
    const middle = entry('entry-2', bureau, '2026-11-15T00:00:00Z');
    const newest = listed(entry('entry-1', comete, '2026-12-09T00:00:00Z'), comete);

    expect(withEntry([newest, older, oldest], middle, bureau)?.map((e) => e.id)).toEqual([
      'entry-1',
      'entry-2',
      'entry-3',
    ]);
  });

  it('leaves the list as it is for a new Watch Entry whose Media the caller does not have', () => {
    const tracked = entry('entry-1', comete, '2026-12-09T12:00:00Z');

    expect(withEntry([older], tracked, undefined)).toEqual([older]);
  });

  it('leaves a list that is not loaded yet for its first read', () => {
    expect(withEntry(undefined, entry('entry-1', comete, '2026-12-09T12:00:00Z'), comete)).toBe(
      undefined,
    );
  });
});
