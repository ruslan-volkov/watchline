/** @jest-environment jsdom */
import { act, type ReactNode, useSyncExternalStore } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import {
  type EntryOutlook,
  useEntryMutations,
  useEntryOutlook,
  useMarkEpisodes,
  useProgressForEntries,
  useWatchEntries,
  useRemoveWithUndo,
  useTrack,
} from '@watchline/client';
import { EntryError, type WatchStatus } from '@watchline/domain';
import { Announcer } from '../announce/Announcer';
import { i18n } from '../i18n/i18n';
import { pressKey, settlePopups } from '../lib/fakePopupEvents';
import { buttonNamed, loaded, shownToasts } from '../lib/renderFakes';
import { lastWatched } from '../lastWatched/lastWatched';
import { toasts } from '../toast/appToasts';
import { Toaster } from '../toast/Toaster';
import { LibraryPage } from './LibraryPage';
import { libraryChoice, type LibraryParams } from './libraryParams';

interface Row {
  id: string;
  media_id: string;
  status: WatchStatus;
  paused: boolean;
  rating: number | null;
  notes: null;
  updated_at: string;
  media: {
    title: string;
    media_type: 'tv' | 'movie';
    tmdb_id: number;
    poster_path: null;
    release_date: string;
  };
}

const row = (title: string, type: 'tv' | 'movie', status: WatchStatus, paused = false): Row => ({
  id: `entry-${title}`,
  media_id: `media-${title}`,
  status,
  paused,
  rating: null,
  notes: null,
  updated_at: '2026-01-01T00:00:00Z',
  media: {
    title,
    media_type: type,
    tmdb_id: title.length,
    poster_path: null,
    release_date: '2024-03-01',
  },
});

let shelf: Row[] = [];
const listeners = new Set<() => void>();
const store = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => shelf,
  set(next: Row[]) {
    shelf = next;
    for (const listener of listeners) listener();
  },
  change(mediaId: string, patch: Partial<Row>) {
    store.set(shelf.map((one) => (one.media_id === mediaId ? { ...one, ...patch } : one)));
  },
};

let outlooks = new Map<string, EntryOutlook>();

jest.mock('@watchline/client', () => ({
  useAnalytics: () => jest.fn(),
  useSession: () => ({ userId: 'user-1' }),
  useWatchEntries: jest.fn(),
  useProgressForEntries: jest.fn(),
  useSeasonProgress: () => new Map(),
  useEntryOutlook: jest.fn(),
  useTrack: jest.fn(),
  useEntryMutations: jest.fn(),
  useRemoveWithUndo: jest.fn(),
  useMarkEpisodes: jest.fn(),
}));
jest.mock('@tanstack/react-router', () => ({
  Link: ({ children, className }: { children: ReactNode; className?: string }) => (
    <a href="/media" className={className}>
      {children}
    </a>
  ),
}));

const [setStatus, update, mark, undoRemove, sendRemove] = Array.from({ length: 5 }, () =>
  jest.fn(),
);
let root: Root;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  shelf = [
    { ...row('High Tide', 'tv', 'watching'), updated_at: '2026-03-01T00:00:00Z' },
    row('Comet', 'movie', 'watching'),
    row('Bitter Roots', 'tv', 'plan_to_watch', true),
    row('Severance', 'tv', 'completed'),
  ];
  outlooks = new Map([
    [
      'entry-High Tide',
      { next: { episode: { seasonNumber: 1, episodeNumber: 3 } }, canComplete: false },
    ],
    ['entry-Comet', { next: {}, canComplete: true }],
  ]);
  for (const fn of [setStatus, update, mark, undoRemove, sendRemove]) fn.mockReset();
  setStatus.mockImplementation(async ({ mediaId, status }) => {
    const before = shelf.find((one) => one.media_id === mediaId)?.status ?? null;
    store.change(mediaId, { status });
    return { entry: { status }, marks: [], previousStatus: before };
  });
  update.mockImplementation(async ({ entryId, patch }) => {
    const found = shelf.find((one) => one.id === entryId);
    if (found) store.change(found.media_id, patch);
  });
  jest.mocked(useEntryOutlook).mockImplementation(() => outlooks);
  jest
    .mocked(useWatchEntries)
    .mockImplementation(() => loaded(useSyncExternalStore(store.subscribe, store.get)) as never);
  jest.mocked(useProgressForEntries).mockReturnValue(loaded([]) as never);
  jest.mocked(useTrack).mockReturnValue({ add: jest.fn(), setStatus } as never);
  jest
    .mocked(useEntryMutations)
    .mockReturnValue({ update: { mutateAsync: update }, remove: {} } as never);
  jest.mocked(useMarkEpisodes).mockReturnValue({ mark, unmark: jest.fn() } as never);
  jest.mocked(useRemoveWithUndo).mockReturnValue((mediaId: string) => {
    const before = shelf;
    store.set(shelf.filter((one) => one.media_id !== mediaId));
    return {
      undo: () => {
        undoRemove(mediaId);
        store.set(before);
      },
      toastClosed: sendRemove,
      whenCancelled: () => {},
    };
  });
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  lastWatched.close();
  for (const toast of toasts.getState()) act(() => toasts.dismiss(toast.id));
  await act(async () => root.unmount());
  document.body.replaceChildren();
  Reflect.deleteProperty(window, 'matchMedia');
});

async function show(params: LibraryParams = {}) {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <LibraryPage choice={libraryChoice(params)} onChoice={() => {}} />
        <Announcer />
        <Toaster />
      </I18nextProvider>,
    ),
  );
  await settlePopups();
}

const named = (name: string) => document.querySelector<HTMLElement>(`button[aria-label="${name}"]`);
const titles = () =>
  [...document.querySelectorAll('[data-layout] > li a .font-bold')].map((t) => t.textContent);
const tab = (name: string) =>
  [...document.querySelectorAll('[role="tab"]')].find((t) => t.textContent?.startsWith(name))
    ?.textContent;
const announced = () => document.querySelector('[role="status"]')?.textContent;
const choices = (role: 'option' | 'menuitem') => [
  ...document.querySelectorAll<HTMLElement>(`[role="${role}"]`),
];
const choice = (role: 'option' | 'menuitem', name: string) =>
  choices(role).find((found) => found.textContent?.startsWith(name));

async function press(element: HTMLElement | null | undefined) {
  await act(async () => {
    element?.focus();
    element?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    element?.click();
  });
  await settlePopups();
}

const openMore = (title: string) => press(named(`More for ${title}`));

describe('the Library’s actions in the usage events', () => {
  it('give every action the source library, in all six views', async () => {
    for (const view of ['plan', 'completed', 'dropped', 'paused', 'everything'] as const) {
      await show({ view });
    }
    await show();

    const sources = [useTrack, useEntryMutations, useRemoveWithUndo].flatMap((hook) =>
      jest.mocked(hook).mock.calls.map(([source]) => source),
    );
    expect(sources.length).toBeGreaterThan(0);
    expect(new Set(sources)).toEqual(new Set(['library']));
  });
});

describe('a Status changed from the Library', () => {
  it('moves the title, announces it, the counts follow and the focus goes to the next title', async () => {
    await show();
    await press(named('Status of High Tide'));
    await press(choice('option', 'Dropped'));

    expect(setStatus).toHaveBeenCalledWith({ mediaId: 'media-High Tide', status: 'dropped' });
    expect(titles()).toEqual(['Comet']);
    expect(tab('Now watching')).toBe('Now watching1, 1 title');
    expect(tab('Dropped')).toBe('Dropped1, 1 title');
    expect(announced()).toBe('Moved to Dropped');
    expect(document.activeElement?.textContent).toContain('Comet');
  });

  it('asks for the last Episode watched when a Series moves to Watching', async () => {
    await show({ view: 'paused' });
    await press(named('Status of Bitter Roots'));
    await press(choice('option', 'Watching'));

    expect(lastWatched.getState()).toMatchObject({ tmdbId: 12, title: 'Bitter Roots' });
  });

  it('sends the focus to the list’s heading when the last title leaves', async () => {
    await show({ view: 'completed' });
    await press(named('Status of Severance'));
    await press(choice('option', 'Watching'));

    expect(document.activeElement?.tagName).toBe('H2');
    expect(document.activeElement?.textContent).toBe('Completed');
  });

  it('says why Completed isn’t possible yet', async () => {
    await show();
    await press(named('Status of High Tide'));

    expect(choice('option', 'Completed')?.textContent).toBe('CompletedNot all out yet');
    expect(choice('option', 'Completed')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('reports a refused change once, with its reason, and then says why in the menu', async () => {
    setStatus.mockRejectedValue(
      new EntryError('not_all_aired', [{ seasonNumber: 2, episodeNumber: 1 }]),
    );
    await show({ view: 'paused' });
    await press(named('Status of Bitter Roots'));
    await press(choice('option', 'Completed'));

    expect(shownToasts()).toEqual([
      'S2E1 hasn’t aired yet: the series can’t be marked completed for now.',
    ]);
    await press(named('Status of Bitter Roots'));
    expect(choice('option', 'Completed')?.textContent).toBe('CompletedNot all out yet');
  });

  it('reports any other failed change once', async () => {
    setStatus.mockRejectedValue(new Error('network down'));
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    await show();
    await press(named('Status of Comet'));
    await press(choice('option', 'Dropped'));

    expect(shownToasts()).toEqual(['Your change couldn’t be saved. Try again.']);
    expect(titles()).toEqual(['High Tide', 'Comet']);
  });

  it('is quiet in a view of one Status and coloured in Everything', async () => {
    await show({ view: 'completed' });
    expect(named('Status of Severance')?.hasAttribute('data-quiet')).toBe(true);
    await act(async () => root.unmount());
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await show({ view: 'everything' });
    expect(named('Status of Severance')?.className).toContain('bg-status-completed-bg');
  });
});

describe('“…” in the Library', () => {
  it('Pauses a title: it leaves Now watching, the counts follow, and it is announced', async () => {
    await show();
    await openMore('High Tide');
    expect(choices('menuitem').map((found) => found.textContent)).toEqual([
      'Pause',
      'Remove from my lists',
    ]);
    await press(choice('menuitem', 'Pause'));

    expect(update).toHaveBeenCalledWith({ entryId: 'entry-High Tide', patch: { paused: true } });
    expect(titles()).toEqual(['Comet']);
    expect(tab('Paused')).toBe('Paused2, 2 titles');
    expect(announced()).toBe('High Tide paused');
    expect(document.activeElement?.textContent).toContain('Comet');
  });

  it('Resumes a Paused title, and marks it Paused where its view doesn’t say so', async () => {
    await show({ view: 'everything', as: 'rows' });
    expect(document.body.textContent).toContain('Series · Paused');
    await openMore('Bitter Roots');
    await press(choice('menuitem', 'Resume'));

    expect(update).toHaveBeenCalledWith({
      entryId: 'entry-Bitter Roots',
      patch: { paused: false },
    });
    expect(announced()).toBe('Bitter Roots resumed');
    expect(document.body.textContent).not.toContain('Series · Paused');
  });

  it('offers no Pause on a Completed title', async () => {
    await show({ view: 'completed' });
    await openMore('Severance');
    expect(choices('menuitem').map((found) => found.textContent)).toEqual(['Remove from my lists']);
  });

  it('Removes a title at once and holds it with an Undo toast that puts it back', async () => {
    await show();
    await openMore('High Tide');
    await press(choice('menuitem', 'Remove'));

    expect(titles()).toEqual(['Comet']);
    expect(tab('Everything')).toBe('Everything3, 3 titles');
    expect(shownToasts()).toEqual(['Removed from your lists']);
    expect(document.activeElement?.textContent).toContain('Comet');
    expect(sendRemove).not.toHaveBeenCalled();

    await press(buttonNamed('Undo'));

    expect(undoRemove).toHaveBeenCalledWith('media-High Tide');
    expect(titles()).toEqual(['High Tide', 'Comet']);
    expect(tab('Everything')).toBe('Everything4, 4 titles');
  });

  it('opens and acts with the keyboard only', async () => {
    await show();
    await act(async () => named('More for Comet')?.focus());
    await pressKey('ArrowDown');
    await settlePopups();
    expect(document.activeElement?.getAttribute('role')).toBe('menuitem');
    await pressKey('ArrowDown');
    expect(document.activeElement?.textContent).toBe('Remove from my lists');
    await pressKey('Escape');
    await settlePopups();
    expect(document.activeElement).toBe(named('More for Comet'));
  });

  it('holds the moves to another Status at a phone’s width, in rows', async () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: true, addEventListener() {}, removeEventListener() {} }),
    });
    await show({ as: 'rows' });
    await openMore('High Tide');

    expect(choices('menuitem').map((found) => found.textContent)).toEqual([
      'Move to Plan to watch',
      'Move to CompletedNot all out yet',
      'Move to Dropped',
      'Pause',
      'Remove from my lists',
    ]);
    await press(choice('menuitem', 'Move to Dropped'));
    expect(setStatus).toHaveBeenCalledWith({ mediaId: 'media-High Tide', status: 'dropped' });
    expect(document.activeElement?.textContent).toContain('Comet');
  });

  it('is named and worded in French', async () => {
    await act(async () => i18n.changeLanguage('fr'));
    await show();
    await press(named('Plus d’actions pour High Tide'));
    expect(choices('menuitem').map((found) => found.textContent)).toEqual([
      'Mettre en pause',
      'Retirer de mes listes',
    ]);
  });
});

describe('the round Mark in Now watching', () => {
  it('Marks the Next Episode once it has Aired, or a Movie once it is out', async () => {
    mark.mockResolvedValue({
      entry: { id: 'entry-High Tide', media_id: 'media-High Tide', status: 'watching' },
      marks: [],
      previousStatus: 'watching',
    });
    await show();
    expect(named('Mark as watched')).not.toBeNull();
    await press(named('Mark S1 E3'));

    expect(mark).toHaveBeenCalledWith({
      mediaId: 'media-High Tide',
      entryId: 'entry-High Tide',
      episodes: [{ seasonNumber: 1, episodeNumber: 3 }],
      mode: 'next',
    });
    expect(shownToasts()).toEqual(['High Tide S1 E3 watched']);
  });

  it('is only in Now watching', async () => {
    await show({ view: 'everything' });
    expect(named('Mark S1 E3')).toBeNull();
    expect(named('Mark as watched')).toBeNull();
  });
});
