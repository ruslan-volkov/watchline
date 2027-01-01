/** @jest-environment jsdom */
import { act, useSyncExternalStore } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { useMedia, useMediaDetails, useSession } from '@watchline/client';
import { type MarkRef, type SeriesCopy, seriesProgress } from '@watchline/domain';
import { i18n } from '../i18n/i18n';
import { buttonNamed } from '../lib/renderFakes';
import { MediaDetailsView } from './MediaDetailsView';
import { episode, season } from './seriesFakes';

jest.mock('@watchline/client', () => ({
  MediaSyncError: class extends Error {},
  useSession: jest.fn(),
  useNow: () => new Date('2026-06-01T12:00:00Z'),
  useMediaDetails: jest.fn(),
  useMedia: jest.fn(),
  useSimilarMedia: () => ({ isPending: true, data: undefined }),
  useWatchEntries: () => ({ isLoading: false, data: undefined }),
  useMarkFlow: (media: never) => jest.requireActual('@watchline/client').useMarkFlow(media),
  useTrack: () => ({ add: jest.fn(), setStatus: jest.fn() }),
}));
jest.mock('@tanstack/react-router', () => ({ Link: () => null }));

const TODAY = '2026-06-01';

const HIGH_TIDE: SeriesCopy & { id: string; mediaType: 'tv'; title: string } = {
  id: 'media-1',
  mediaType: 'tv',
  title: 'High Tide',
  run: 'running',
  seasons: [
    season(0, [{ ...episode(0, 1), title: 'Episode 1' }]),
    season(1, [episode(1, 1), episode(1, 2)]),
    season(2, [episode(2, 1), episode(2, 2), episode(2, 3, '2026-07-01')]),
  ],
};

let marked: MarkRef[] = [];
const listeners = new Set<() => void>();
const marks = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => marked,
  set(next: MarkRef[]) {
    marked = next;
    for (const listener of listeners) listener();
  },
};
const same = (a: MarkRef) => (b: MarkRef) =>
  a.seasonNumber === b.seasonNumber && a.episodeNumber === b.episodeNumber;
const change = {
  entry: { id: 'entry-1', media_id: 'media-1', status: 'watching' },
  previousStatus: 'watching',
};

let root: Root;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  marked = [];
  jest.mocked(useSession).mockReturnValue({ userId: 'user-1' } as never);
  jest.mocked(useMediaDetails).mockReturnValue({
    isPending: false,
    isError: false,
    refetch: jest.fn(),
    data: {
      tmdbId: 1,
      mediaType: 'tv',
      title: 'High Tide',
      overview: '',
      posterPath: null,
      releaseDate: '2024-03-01',
      genres: [],
    },
  } as never);
  jest.mocked(useMedia).mockImplementation(() => {
    const shown = useSyncExternalStore(marks.subscribe, marks.get);
    return {
      copy: HIGH_TIDE,
      entry: { id: 'entry-1', status: 'watching', paused: false, rating: null, notes: null },
      progress: seriesProgress(HIGH_TIDE, shown, TODAY),
      isLoading: false,
      syncError: null,
      isMarked: (episode: MarkRef) => shown.some(same(episode)),
      markEpisodes: async (episodes: MarkRef[]) => {
        marks.set([...marks.get(), ...episodes]);
        return change;
      },
      unmarkEpisodes: async (episodes: MarkRef[]) => {
        marks.set(marks.get().filter((m) => !episodes.some(same(m))));
        return change;
      },
    } as never;
  });
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

async function show() {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <MediaDetailsView media={{ mediaType: 'tv', tmdbId: 1 }} />
      </I18nextProvider>,
    ),
  );
}

async function press(element: Element | null | undefined) {
  await act(async () => {
    if (element instanceof HTMLElement) {
      element.focus();
      element.click();
    }
  });
}

const fold = (name: string) => buttonNamed(name);
const isOpen = (name: string) => fold(name)?.getAttribute('aria-expanded') === 'true';
const checkbox = (name: string) =>
  [...document.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].find((box) =>
    box.getAttribute('aria-label')?.startsWith(name),
  );
const count = (name: string) =>
  fold(name)?.closest('li')?.querySelector('[data-season-count]')?.textContent;

describe('the Seasons on the Media page', () => {
  it('open the one in progress, the others and the Specials folded', async () => {
    marked = [
      { seasonNumber: 1, episodeNumber: 1 },
      { seasonNumber: 1, episodeNumber: 2 },
    ];
    await show();

    expect([isOpen('Season 1'), isOpen('Season 2'), isOpen('Specials')]).toEqual([
      false,
      true,
      false,
    ]);
  });

  it('fold and open with the button, which says whether its Season is open', async () => {
    await show();
    const seasonOne = fold('Season 1');
    const panel = document.getElementById(seasonOne?.getAttribute('aria-controls') ?? '');

    expect(seasonOne?.tagName).toBe('BUTTON');
    expect(isOpen('Season 1')).toBe(true);
    expect(panel?.hidden).toBe(false);
    await press(seasonOne);

    expect(isOpen('Season 1')).toBe(false);
    expect(panel?.hidden).toBe(true);
  });

  it('all open with "Open all", which then folds them all', async () => {
    await show();

    await press(buttonNamed('Open all'));
    expect([isOpen('Season 1'), isOpen('Season 2'), isOpen('Specials')]).toEqual([
      true,
      true,
      true,
    ]);
    expect(document.activeElement).toBe(buttonNamed('Close all'));

    await press(buttonNamed('Close all'));
    expect([isOpen('Season 1'), isOpen('Season 2'), isOpen('Specials')]).toEqual([
      false,
      false,
      false,
    ]);
  });

  it('count all their listed Episodes, while the check Marks the Aired ones', async () => {
    await show();
    await press(buttonNamed('Open all'));

    expect(count('Season 2')).toBe('0/3');
    await press(checkbox('Mark Season 2 watched'));
    await press(buttonNamed('Only this season'));

    expect(count('Season 2')).toBe('2/3');
    expect(checkbox('Unmark Season 2')?.checked).toBe(true);
    expect(checkbox('3. Tide 2.3')).toBeUndefined();
    expect(document.body.textContent).toContain('Tide 2.3Episode 3 · July 1, 2026');
  });

  it('say an Episode’s number under its title once, not again when the title is the number', async () => {
    await show();
    await press(buttonNamed('Open all'));

    expect(document.body.textContent).toContain('Tide 1.2Episode 2 · January 1, 2026');
    expect(document.body.textContent).toContain('Episode 1January 1, 2026');
  });

  it('stay as they are when the last Episode of the open Season is Marked', async () => {
    marked = [{ seasonNumber: 1, episodeNumber: 1 }];
    await show();

    await press(checkbox('2. Tide 1.2'));

    expect(checkbox('2. Tide 1.2')?.checked).toBe(true);
    expect([isOpen('Season 1'), isOpen('Season 2')]).toEqual([true, false]);
  });
});
