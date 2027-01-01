/** @jest-environment jsdom */
import { act, type ReactNode, useSyncExternalStore } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { useMedia, useMediaDetails, useSession } from '@watchline/client';
import type { WatchStatus } from '@watchline/domain';
import { Announcer } from '../announce/Announcer';
import { i18n } from '../i18n/i18n';
import { pressKey, settlePopups } from '../lib/fakePopupEvents';
import { lastWatched } from '../lastWatched/lastWatched';
import { buttonNamed, shownToasts } from '../lib/renderFakes';
import { toasts } from '../toast/appToasts';
import { Toaster } from '../toast/Toaster';
import { MediaDetailsView } from './MediaDetailsView';

interface Entry {
  id: string;
  media_id: string;
  status: WatchStatus;
  paused: boolean;
  rating: number | null;
  notes: string | null;
}

const COMET: Entry = {
  id: 'entry-1',
  media_id: 'media-1',
  status: 'completed',
  paused: false,
  rating: 4,
  notes: null,
};

let shown: Entry | null = null;
const listeners = new Set<() => void>();
const store = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => shown,
  set(next: Entry | null) {
    shown = next;
    for (const listener of listeners) listener();
  },
};

const edit = jest.fn();
const mockTrackAdd = jest.fn();
const sendRemove = jest.fn();

jest.mock('@watchline/client', () => ({
  MediaSyncError: class extends Error {},
  useSession: jest.fn(),
  useNow: () => new Date('2026-06-01T12:00:00Z'),
  useMediaDetails: jest.fn(),
  useMedia: jest.fn(),
  useSimilarMedia: () => ({ isPending: true, data: undefined }),
  useWatchEntries: () => ({ isLoading: false, data: undefined }),
  useMarkFlow: () => ({}),
  useTrack: () => ({ add: mockTrackAdd, setStatus: jest.fn() }),
}));
jest.mock('@tanstack/react-router', () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="/search">{children}</a>,
}));

let root: Root;

const details = (mediaType: 'movie' | 'tv', title: string) => ({
  isPending: false,
  isError: false,
  refetch: jest.fn(),
  data: {
    tmdbId: 1,
    mediaType,
    title,
    overview: 'A rock on its way.',
    posterPath: null,
    releaseDate: '2024-03-01',
    runtime: 101,
    genres: [],
  },
});

beforeEach(async () => {
  await i18n.changeLanguage('en');
  jest.mocked(useMediaDetails).mockReturnValue(details('movie', 'Comet') as never);
  jest.mocked(useSession).mockReturnValue({ userId: 'user-1' } as never);
  mockTrackAdd.mockReset();
  shown = { ...COMET };
  edit.mockReset();
  sendRemove.mockReset();
  edit.mockImplementation(async (patch: Partial<Entry>) => {
    if (shown) store.set({ ...shown, ...patch });
  });
  jest.mocked(useMedia).mockImplementation(() => {
    const entry = useSyncExternalStore(store.subscribe, store.get);
    return {
      copy: { id: 'media-1', mediaType: 'movie', seasons: [] },
      entry,
      progress: null,
      isLoading: false,
      syncError: null,
      isMarked: () => false,
      edit,
      pause: jest.fn(),
      setStatus: jest.fn(),
      removeWithUndo: () => {
        const before = shown;
        store.set(null);
        return {
          undo: () => store.set(before),
          toastClosed: sendRemove,
          whenCancelled: () => {},
        };
      },
    } as never;
  });
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  for (const toast of toasts.getState()) act(() => toasts.dismiss(toast.id));
  await act(async () => root.unmount());
  document.body.replaceChildren();
  lastWatched.close();
});

async function show(mediaType: 'movie' | 'tv' = 'movie') {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <MediaDetailsView media={{ mediaType, tmdbId: 1 }} />
        <Announcer />
        <Toaster />
      </I18nextProvider>,
    ),
  );
  await settlePopups();
}

async function press(element: Element | null | undefined) {
  await act(async () => {
    if (element instanceof HTMLElement) {
      element.focus();
      element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
      element.click();
    }
  });
  await settlePopups();
}

const statusPill = () =>
  document.querySelector<HTMLElement>('aside[aria-label="Your entry"] [data-status]');
const slider = () => document.querySelector<HTMLInputElement>('input[type="range"]');
const yourEntry = () => document.querySelector('aside[aria-label="Your entry"]');
const nextSave = () =>
  new Promise<void>((resolve) => {
    const saveAsBefore = edit.getMockImplementation();
    edit.mockImplementationOnce(async (patch: Partial<Entry>) => {
      await saveAsBefore?.(patch);
      resolve();
    });
  });
const waitFor = (save: Promise<void>) => act(() => save);

describe('the Rating in "Your entry"', () => {
  it('is named, and tells a screen reader its value out of 5', async () => {
    await show();

    expect(slider()?.getAttribute('aria-label')).toBe('Your rating');
    expect(slider()?.getAttribute('aria-valuetext')).toBe('4 out of 5');
    expect(slider()?.value).toBe('4');
  });

  it('takes a half with the arrow keys and saves it in place, leaving the notes alone', async () => {
    shown = { ...COMET, rating: 3, notes: 'Loved it' };
    await show();

    const saved = nextSave();
    await act(async () => slider()?.focus());
    await pressKey('ArrowRight');

    expect(slider()?.getAttribute('aria-valuetext')).toBe('3.5 out of 5');
    expect(edit).not.toHaveBeenCalled();
    await waitFor(saved);
    expect(edit.mock.calls).toEqual([[{ rating: 3.5 }]]);
    expect(yourEntry()?.textContent).toContain('Loved it');
  });

  it('saves only where a run of key presses stops', async () => {
    await show();

    const saved = nextSave();
    await act(async () => slider()?.focus());
    await pressKey('ArrowLeft');
    await pressKey('ArrowLeft');
    await pressKey('ArrowLeft');
    await waitFor(saved);

    expect(edit.mock.calls).toEqual([[{ rating: 2.5 }]]);
  });

  it('is saved at once when the focus leaves it', async () => {
    await show();

    await act(async () => slider()?.focus());
    await pressKey('ArrowRight');
    await act(async () => buttonNamed('Notes')?.focus());

    expect(edit.mock.calls).toEqual([[{ rating: 4.5 }]]);
  });

  it('is cleared with Delete, and says so', async () => {
    await show();

    const saved = nextSave();
    await act(async () => slider()?.focus());
    await pressKey('Delete');

    expect(slider()?.getAttribute('aria-valuetext')).toBe('Not rated yet');
    expect(slider()?.value).toBe('0');
    await waitFor(saved);
    expect(edit).toHaveBeenCalledWith({ rating: null });
  });

  it('is cleared with its button, and the focus stays on the Rating', async () => {
    await show();

    await press(buttonNamed('Clear rating'));

    expect(edit).toHaveBeenCalledWith({ rating: null });
    expect(document.activeElement).toBe(slider());
    expect(buttonNamed('Clear rating')).toBeUndefined();
  });

  it('takes a half from a press on a star’s left side', async () => {
    shown = { ...COMET, rating: null };
    await show();

    await press(document.querySelector('[data-value="2.5"]'));

    expect(edit).toHaveBeenCalledWith({ rating: 2.5 });
    expect(slider()?.getAttribute('aria-valuetext')).toBe('2.5 out of 5');
  });

  it('previews the Rating under the pointer, and saves nothing until the press', async () => {
    shown = { ...COMET, rating: 2 };
    await show();
    const point = (type: string, target: Element | null | undefined) =>
      act(async () => {
        target?.dispatchEvent(new MouseEvent(type, { bubbles: true }));
      });
    const star = document.querySelector('[data-value="4.5"]');

    await point('pointermove', star);
    expect(yourEntry()?.textContent).toContain('4.5/5');
    expect(slider()?.getAttribute('aria-valuetext')).toBe('2 out of 5');

    await point('pointerout', star);
    expect(yourEntry()?.textContent).toContain('2/5');
    expect(edit).not.toHaveBeenCalled();
  });
});

describe('the notes in "Your entry"', () => {
  const notes = () => document.querySelector<HTMLTextAreaElement>('textarea');
  const type = (text: string) =>
    act(async () => {
      const field = notes() as HTMLTextAreaElement;
      const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
      setValue?.call(field, text);
      field.dispatchEvent(new Event('input', { bubbles: true }));
    });

  it('open in place and are saved with a button, leaving the Rating alone', async () => {
    await show();

    await press(buttonNamed('Notes'));
    expect(notes()?.getAttribute('aria-label')).toBe('Notes on Comet');
    expect(document.activeElement).toBe(notes());
    await type('  A slow burn  ');
    await press(buttonNamed('Save notes'));

    expect(edit).toHaveBeenCalledWith({ notes: 'A slow burn' });
    expect(notes()).toBeNull();
    expect(yourEntry()?.textContent).toContain('A slow burn');
    expect(document.querySelector('[role="status"]')?.textContent).toBe('Notes saved');
    expect(document.activeElement).toBe(buttonNamed('Notes'));
  });

  it('keep what was typed when the save fails', async () => {
    edit.mockRejectedValue(new Error('offline'));
    await show();

    await press(buttonNamed('Notes'));
    await type('Typed before the failure');
    await press(buttonNamed('Save notes'));

    expect(notes()?.value).toBe('Typed before the failure');
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(
      'Your notes weren’t saved. Try again.',
    );
  });
});

describe('Remove from "Your entry"', () => {
  it('shows the Media as not tracked at once, with the focus on "Add to my lists"', async () => {
    await show();

    await press(buttonNamed('Remove from my lists'));

    expect(yourEntry()?.textContent).toContain('Not on your lists');
    expect(statusPill()?.textContent).toContain('Add to my lists');
    expect(document.activeElement).toBe(statusPill());
    expect(slider()).toBeNull();
    expect(shownToasts()).toEqual(['Removed from your lists']);
    expect(sendRemove).not.toHaveBeenCalled();
  });

  it('comes back whole with Undo, the focus on its Status', async () => {
    await show();
    await press(buttonNamed('Remove from my lists'));

    await press(buttonNamed('Undo'));

    expect(statusPill()?.textContent).toContain('Completed');
    expect(document.activeElement).toBe(statusPill());
    expect(slider()?.getAttribute('aria-valuetext')).toBe('4 out of 5');
    expect(shownToasts()).toEqual([]);
  });
});

describe('a Series set to Watching on its page', () => {
  const nowWatching = { entry: { status: 'watching' }, marks: [], previousStatus: null };

  beforeEach(() => {
    jest.mocked(useMediaDetails).mockReturnValue(details('tv', 'High Tide') as never);
  });

  it('asks for the last Episode watched', async () => {
    shown = { ...COMET, status: 'plan_to_watch' };
    const setStatus = jest.fn(async () => nowWatching);
    const shownMedia = jest.mocked(useMedia).getMockImplementation();
    jest.mocked(useMedia).mockImplementation(
      (ref) =>
        ({
          ...(shownMedia?.(ref) as object),
          copy: { id: 'media-1', mediaType: 'tv', title: 'High Tide', seasons: [] },
          setStatus,
        }) as never,
    );
    await show('tv');

    await press(statusPill());
    await press(
      [...document.querySelectorAll('[role="option"]')].find((option) =>
        option.textContent?.startsWith('Watching'),
      ),
    );

    expect(setStatus).toHaveBeenCalledWith('watching');
    expect(lastWatched.getState()).toMatchObject({ tmdbId: 1, title: 'High Tide' });
  });

  it('asks a visitor with no session for the last Episode watched, once Tracked', async () => {
    jest.mocked(useSession).mockReturnValue(null as never);
    mockTrackAdd.mockResolvedValue(nowWatching);
    await show('tv');

    await press(statusPill());
    await press(
      [...document.querySelectorAll('[role="option"]')].find((option) =>
        option.textContent?.startsWith('Watching'),
      ),
    );

    expect(mockTrackAdd).toHaveBeenCalledWith(expect.objectContaining({ status: 'watching' }));
    expect(lastWatched.getState()).toMatchObject({ tmdbId: 1, title: 'High Tide' });
  });
});
