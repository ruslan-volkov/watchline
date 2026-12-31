/** @jest-environment jsdom */
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { useSimilarMedia, useWatchEntries } from '@watchline/client';
import type { MediaSummary, WatchStatus } from '@watchline/domain';
import { i18n } from '../i18n/i18n';
import { buttonNamed, loaded } from '../lib/renderFakes';
import { MoreLikeThis } from './MoreLikeThis';

const mockTrack = jest.fn();

jest.mock('@watchline/client', () => ({
  useAnalytics: () => mockTrack,
  useSimilarMedia: jest.fn(),
  useWatchEntries: jest.fn(),
}));
jest.mock('@tanstack/react-router', () => ({
  Link: ({ children, onClick }: { children: ReactNode; onClick?: () => void }) => (
    <a
      href="/media"
      onClick={(event) => {
        event.preventDefault();
        onClick?.();
      }}
    >
      {children}
    </a>
  ),
}));

const pending = { isPending: true, isLoading: true, isError: false, data: undefined };
const failed = { isPending: false, isLoading: false, isError: true, data: undefined };
const noSession = { isPending: true, isLoading: false, isError: false, data: undefined };

const title = (tmdbId: number, over: Partial<MediaSummary> = {}): MediaSummary => ({
  tmdbId,
  mediaType: 'movie',
  title: `Title ${tmdbId}`,
  posterPath: null,
  releaseDate: '2021-09-15',
  ...over,
});
const SEVEN = [1, 2, 3, 4, 5, 6, 7].map((id) => title(id));

const entry = (tmdbId: number, status: WatchStatus) => ({
  id: `e-${tmdbId}`,
  media_id: `m-${tmdbId}`,
  media: { media_type: 'movie', tmdb_id: tmdbId },
  status,
  paused: false,
});

let root: Root;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  mockTrack.mockClear();
  jest.mocked(useWatchEntries).mockReturnValue({ ...loaded([]), isLoading: false } as never);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

function given(similar: unknown, entries?: unknown) {
  jest.mocked(useSimilarMedia).mockReturnValue(similar as never);
  if (entries) jest.mocked(useWatchEntries).mockReturnValue(entries as never);
}

const entriesOf = (...entries: unknown[]) => ({ ...loaded(entries), isLoading: false });

async function show() {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <MoreLikeThis media={{ mediaType: 'movie', tmdbId: 693134 }} />
      </I18nextProvider>,
    ),
  );
}

const shownTitles = () =>
  [...document.querySelectorAll('section li a [data-title]')].map((t) => t.textContent);
const notes = () =>
  [...document.querySelectorAll('section li [data-note]')].map((t) => t.textContent);

describe('More like this', () => {
  it('shows five titles under its heading, and the rest behind Show more', async () => {
    given(loaded(SEVEN));
    await show();

    expect(document.querySelector('h2')?.textContent).toBe('More like this');
    expect(shownTitles()).toEqual(['Title 1', 'Title 2', 'Title 3', 'Title 4', 'Title 5']);

    await act(async () => buttonNamed('Show more')?.click());

    expect(shownTitles()).toHaveLength(7);
    expect(buttonNamed('Show more')).toBeUndefined();
    expect(document.activeElement?.textContent).toContain('Title 6');
    expect(mockTrack).not.toHaveBeenCalled();
  });

  it('puts the titles not on the person’s lists first, then the tracked ones', async () => {
    given(loaded(SEVEN), entriesOf(entry(1, 'completed'), entry(3, 'watching')));
    await show();
    await act(async () => buttonNamed('Show more')?.click());

    expect(shownTitles()).toEqual([
      'Title 2',
      'Title 4',
      'Title 5',
      'Title 6',
      'Title 7',
      'Title 1',
      'Title 3',
    ]);
  });

  it('notes a tracked title’s Status, and the type and year of the others', async () => {
    given(
      loaded([title(1), title(2, { mediaType: 'tv', releaseDate: null })]),
      entriesOf(entry(1, 'completed')),
    );
    await show();

    expect(shownTitles()).toEqual(['Title 2', 'Title 1']);
    expect(notes()).toEqual(['Series', 'Completed']);
  });

  it('waits for the person’s lists before setting the order', async () => {
    given(loaded(SEVEN), pending);
    await show();
    expect(document.querySelector('section')).toBeNull();

    given(loaded(SEVEN), entriesOf(entry(1, 'completed')));
    await show();
    expect(shownTitles()[0]).toBe('Title 2');
  });

  it('keeps its order when a title is tracked elsewhere, showing its new Status', async () => {
    given(loaded(SEVEN));
    await show();

    given(loaded(SEVEN), entriesOf(entry(2, 'watching')));
    await show();

    expect(shownTitles()).toEqual(['Title 1', 'Title 2', 'Title 3', 'Title 4', 'Title 5']);
    expect(notes()[1]).toBe('Watching');
  });

  it('shows what there is when there are fewer than five, with no Show more', async () => {
    given(loaded([title(1), title(2)]));
    await show();

    expect(shownTitles()).toEqual(['Title 1', 'Title 2']);
    expect(buttonNamed('Show more')).toBeUndefined();
  });

  it('orders for a visitor with no session, whose lists are never read', async () => {
    given(loaded([title(1)]), noSession);
    await show();

    expect(shownTitles()).toEqual(['Title 1']);
  });

  it.each([
    ['while it loads', pending],
    ['when it failed', failed],
    ['when there are none', loaded([])],
  ])('shows nothing at all %s', async (_, similar) => {
    given(similar);
    await show();

    expect(document.body.textContent).toBe('');
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it('sends media_opened from similar_media when a title is opened', async () => {
    given(loaded([title(438631)]));
    await show();

    await act(async () => document.querySelector<HTMLAnchorElement>('section li a')?.click());

    expect(mockTrack).toHaveBeenCalledWith('media_opened', {
      media_type: 'movie',
      tmdb_id: 438631,
      source: 'similar_media',
    });
  });

  it('is named in French for a French reader', async () => {
    await i18n.changeLanguage('fr');
    given(loaded(SEVEN));
    await show();

    expect(document.querySelector('h2')?.textContent).toBe('Dans le même genre');
    expect(buttonNamed('Voir plus')).toBeDefined();
    expect(notes()[0]).toBe('Film · 2021');
  });
});
