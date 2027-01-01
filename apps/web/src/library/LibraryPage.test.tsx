/** @jest-environment jsdom */
import { act, type ReactNode, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import {
  useProgressForEntries,
  useSeasonProgress,
  useSession,
  useWatchEntries,
} from '@watchline/client';
import type { MediaType, SeasonProgress, WatchStatus } from '@watchline/domain';
import { Announcer } from '../announce/Announcer';
import { i18n } from '../i18n/i18n';
import { pressKey, settlePopups } from '../lib/fakePopupEvents';
import { buttonNamed, loaded } from '../lib/renderFakes';
import { LibraryPage } from './LibraryPage';
import { libraryChoice, type LibraryPageChoice, type LibraryParams } from './libraryParams';

const mockTrack = jest.fn();

jest.mock('@watchline/client', () => ({
  useAnalytics: () => mockTrack,
  useSession: jest.fn(),
  useWatchEntries: jest.fn(),
  useProgressForEntries: jest.fn(),
  useSeasonProgress: jest.fn(),
  useEntryOutlook: () => new Map(),
  useTrack: () => ({}),
  useEntryMutations: () => ({}),
  useRemoveWithUndo: () => jest.fn(),
  useMarkEpisodes: () => ({}),
}));
jest.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    className,
    to,
    onClick,
  }: {
    children: ReactNode;
    className?: string;
    to?: string;
    onClick?: () => void;
  }) => (
    <a
      href={to ?? '/media'}
      className={className}
      onClick={(event) => {
        event.preventDefault();
        onClick?.();
      }}
    >
      {children}
    </a>
  ),
}));

interface Over {
  type?: MediaType;
  status?: WatchStatus;
  paused?: boolean;
  rating?: number | null;
  changed?: string;
  released?: string | null;
}

const entry = (title: string, over: Over = {}) => ({
  id: `entry-${title}`,
  media_id: `media-${title}`,
  status: over.status ?? 'watching',
  paused: over.paused ?? false,
  rating: over.rating ?? null,
  updated_at: over.changed ?? '2026-01-01T00:00:00Z',
  media: {
    title,
    media_type: over.type ?? 'tv',
    tmdb_id: title.length,
    poster_path: null,
    release_date: over.released === undefined ? '2024-03-01' : over.released,
  },
});

const LIBRARY = [
  entry('High Tide', { changed: '2026-03-01T00:00:00Z' }),
  entry('Comet', { type: 'movie', changed: '2026-02-01T00:00:00Z' }),
  entry('Bitter Roots', { status: 'plan_to_watch', paused: true }),
  entry('Echoes of Silence', { type: 'movie', status: 'completed', rating: 4.5 }),
  entry('Severance', { status: 'completed', rating: 3.5 }),
  entry('Lost Coast', { status: 'dropped' }),
];

let root: Root;
let choices: LibraryPageChoice[];
let progress: Map<string, SeasonProgress>;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  mockTrack.mockClear();
  choices = [];
  progress = new Map([['entry-High Tide', { season: 1, watched: 2, total: 8 }]]);
  jest.mocked(useSession).mockReturnValue({ userId: 'user-1' } as never);
  jest.mocked(useWatchEntries).mockReturnValue(loaded(LIBRARY) as never);
  jest.mocked(useProgressForEntries).mockReturnValue(loaded([{}, {}, {}]) as never);
  jest.mocked(useSeasonProgress).mockImplementation(() => progress);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

function Library({ initial }: { initial: LibraryParams }) {
  const [choice, setChoice] = useState(libraryChoice(initial));
  return (
    <LibraryPage
      choice={choice}
      onChoice={(next) => {
        choices.push(next);
        setChoice(next);
      }}
    />
  );
}

async function show(initial: LibraryParams = {}) {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <Library initial={initial} />
        <Announcer />
      </I18nextProvider>,
    ),
  );
  await settlePopups();
}

const announced = () => document.querySelector('[role="status"]')?.textContent;
const tabs = () => [...document.querySelectorAll<HTMLElement>('[role="tab"]')];
const tab = (name: string) => tabs().find((found) => found.textContent?.startsWith(name));
const selectedTab = () => tabs().find((found) => found.getAttribute('aria-selected') === 'true');
const shownTitles = () =>
  [...document.querySelectorAll('[data-layout] > li a')].map(
    (a) => a.querySelector('.font-bold')?.textContent,
  );
const countersList = () => document.querySelector('main > div > ul');
const counters = () => countersList()?.textContent;
const click = async (element: HTMLElement | undefined) => {
  await act(async () => element?.click());
  await settlePopups();
};

describe('the Library’s views', () => {
  it('opens on Now watching, with six tabs and their counts', async () => {
    await show();

    expect(document.querySelector('h1')?.textContent).toBe('Library');
    expect(tabs().map((found) => found.textContent)).toEqual([
      'Now watching2, 2 titles',
      'Plan to watch0, 0 titles',
      'Completed2, 2 titles',
      'Dropped1, 1 title',
      'Paused1, 1 title',
      'Everything6, 6 titles',
    ]);
    expect(selectedTab()).toBe(tab('Now watching'));
    expect(shownTitles()).toEqual(['High Tide', 'Comet']);
  });

  it('shows the counters in one line above the title', async () => {
    await show();

    expect(counters()).toBe('3 episodes1 series1 movieaverage rating 4');
    const list = countersList();
    expect(list?.getAttribute('aria-label')).toBe('Your counters');
    expect(list?.compareDocumentPosition(document.querySelector('h1') as Node)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it('moves between tabs with the arrow keys, and opens the view with Enter', async () => {
    await show();
    await act(async () => selectedTab()?.focus());

    await pressKey('ArrowRight');
    expect(document.activeElement).toBe(tab('Plan to watch'));
    await pressKey('ArrowRight');
    expect(document.activeElement).toBe(tab('Completed'));
    await act(async () => (document.activeElement as HTMLElement).click());

    expect(choices.at(-1)?.view).toBe('completed');
    expect(selectedTab()).toBe(tab('Completed'));
  });

  it('announces the number of titles when it changes', async () => {
    await show();
    expect(announced()).toBe('2 titles shown');

    await click(tab('Dropped'));
    expect(announced()).toBe('1 title shown');
  });

  it('writes the Status quietly in a view of one Status', async () => {
    await show({ view: 'completed' });

    const badges = [...document.querySelectorAll('[data-status]')];
    expect(badges.map((badge) => badge.textContent)).toEqual(['Completed', 'Completed']);
    expect(badges.every((badge) => badge.hasAttribute('data-quiet'))).toBe(true);
  });

  it.each(['paused', 'everything'] as const)(
    'shows the Status in its colour and in words in %s',
    async (view) => {
      await show({ view });

      const badges = [...document.querySelectorAll('[data-status]')];
      expect(badges.length).toBeGreaterThan(0);
      for (const badge of badges) {
        expect(badge.hasAttribute('data-quiet')).toBe(false);
        expect(badge.className).toContain('bg-status-');
        expect(badge.textContent).not.toBe('');
      }
    },
  );

  it('shows Season Progress on a Series, named by its Season', async () => {
    await show();

    const dots = document.querySelector('[role="img"]');
    expect(dots?.getAttribute('aria-label')).toBe('Season 1: 2 of 8 episodes watched');
    expect(document.body.textContent).toContain('S1 · 2/8');
  });
});

describe('the Library’s filter', () => {
  it('shows only Series, the counts follow and the counters don’t', async () => {
    await show();
    await click(buttonNamed('Series'));

    expect(choices.at(-1)).toMatchObject({ filter: 'tv' });
    expect(shownTitles()).toEqual(['High Tide']);
    expect(tab('Completed')?.textContent).toBe('Completed1, 1 title');
    expect(tab('Everything')?.textContent).toBe('Everything4, 4 titles');
    expect(counters()).toBe('3 episodes1 series1 movieaverage rating 4');
  });

  it('is kept when the view changes, and the sort goes back to last change', async () => {
    await show({ type: 'movie', sort: 'title' });
    await click(tab('Completed'));

    expect(choices.at(-1)).toEqual({
      view: 'completed',
      filter: 'movie',
      sort: 'changed',
      layout: 'posters',
    });
    expect(shownTitles()).toEqual(['Echoes of Silence']);
  });

  it('says so when it empties a view, and offers Show all', async () => {
    await show({ view: 'dropped', type: 'movie' });

    expect(document.body.textContent).toContain('No movies in “Dropped”.');
    await click(buttonNamed('Show all'));
    expect(choices.at(-1)?.filter).toBe('all');
    expect(shownTitles()).toEqual(['Lost Coast']);
  });
});

describe('the Library’s sort and layout', () => {
  it('sorts by the address’s choice', async () => {
    await show({ view: 'everything', sort: 'rating' });

    expect(shownTitles().slice(0, 2)).toEqual(['Echoes of Silence', 'Severance']);
    const sortBy = document.querySelector('[role="combobox"]');
    expect(sortBy?.textContent).toContain('Rating');
  });

  it('offers every sort in “Sort by”, with the arrow keys', async () => {
    await show();
    const sortBy = document.querySelector<HTMLElement>('[role="combobox"]');
    await act(async () => sortBy?.focus());
    await pressKey('ArrowDown');
    await settlePopups();

    const options = [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent);
    expect(options).toEqual(['Last change', 'Title', 'Year', 'Rating', 'Status']);
    await pressKey('ArrowDown');
    expect(document.activeElement?.textContent).toBe('Title');
  });

  it('shows rows with only the columns of their view', async () => {
    await show({ view: 'completed', as: 'rows' });

    const rows = [...document.querySelectorAll('[data-layout="rows"] > li')];
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('Rated 4.5 out of 5');
    expect(rows[0].textContent).toContain('2024');
    expect(rows[0].querySelector('img, [aria-hidden="true"].w-12')).not.toBeNull();

    await click(tab('Now watching'));
    const watching = [...document.querySelectorAll('[data-layout="rows"] > li')];
    expect(watching[0].textContent).toContain('S1 · 2/8');
    expect(watching[0].textContent).not.toContain('Not rated');
    expect(watching[0].textContent).not.toContain('2024');
  });

  it('switches between posters and rows', async () => {
    await show();
    expect(document.querySelector('[data-layout="posters"]')).not.toBeNull();

    await click(buttonNamed('Rows'));
    expect(choices.at(-1)?.layout).toBe('rows');
    expect(document.querySelector('[data-layout="rows"]')).not.toBeNull();
    expect(buttonNamed('Rows')?.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('an empty Library', () => {
  it('gives each view its own empty text', async () => {
    await show({ view: 'plan' });

    expect(document.body.textContent).toContain(
      'Nothing planned yet. Titles you mean to watch show here.',
    );
  });

  it.each([
    [
      'a User with no entries',
      () => jest.mocked(useWatchEntries).mockReturnValue(loaded([]) as never),
    ],
    ['a visitor with no session', () => jest.mocked(useSession).mockReturnValue(null)],
  ])('leads %s to Media Search', async (_who, arrange) => {
    arrange();
    await show();

    expect(document.body.textContent).toContain('Your Library is empty.');
    expect(document.querySelector('a[href="/search"]')?.textContent).toBe('Find a title');
    expect(tab('Everything')?.textContent).toBe('Everything0, 0 titles');
  });

  it('announces its loading', async () => {
    jest
      .mocked(useWatchEntries)
      .mockReturnValue({ isPending: true, isError: false, data: undefined } as never);
    await show();

    expect(announced()).toBe('Loading your Library…');
  });

  it('says it failed, with a way to try again', async () => {
    const failed = { isPending: false, isError: true, data: undefined, refetch: jest.fn() };
    jest.mocked(useWatchEntries).mockReturnValue(failed as never);
    await show();

    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      'Your Library couldn’t be loaded.',
    );
    await click(buttonNamed('Try again'));
    expect(failed.refetch).toHaveBeenCalled();
  });
});

describe('the Library in French', () => {
  it('names its views and controls in French', async () => {
    await i18n.changeLanguage('fr');
    await show();

    expect(tabs().map((found) => found.textContent?.replace(/\d.*$/, ''))).toEqual([
      'En cours',
      'À voir',
      'Vus',
      'Abandonnés',
      'En pause',
      'Tout',
    ]);
    expect(document.body.textContent).toContain('Trier par');
    expect(counters()).toBe('3 épisodes1 série1 filmnote moyenne 4');
  });
});

describe('the Library’s usage events', () => {
  it('sends nothing for the view the address opens on', async () => {
    await show({ view: 'completed' });

    expect(mockTrack).not.toHaveBeenCalled();
  });

  it('sends each view someone switches to, once, and nothing for the one already shown', async () => {
    await show();

    await click(tab('Now watching'));
    await click(tab('Plan to watch'));
    await click(tab('Everything'));

    expect(mockTrack.mock.calls).toEqual([
      ['view_changed', { page: 'library', view: 'plan' }],
      ['view_changed', { page: 'library', view: 'everything' }],
    ]);
  });

  it('sends nothing for the filter, the sort or posters and rows', async () => {
    await show();

    await click(buttonNamed('Series'));
    await click(buttonNamed('Rows'));
    await click(buttonNamed('Posters'));
    const press = async (element: HTMLElement | null | undefined) => {
      await act(async () => {
        element?.focus();
        element?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        element?.click();
      });
      await settlePopups();
    };
    await press(document.querySelector<HTMLElement>('[role="combobox"]'));
    await press(
      [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
        (option) => option.textContent === 'Title',
      ),
    );

    expect(choices.at(-1)).toMatchObject({ filter: 'tv', sort: 'title', layout: 'posters' });
    expect(mockTrack).not.toHaveBeenCalled();
  });

  it('sends a title opened from the Library with its source', async () => {
    await show();

    await click(
      [...document.querySelectorAll<HTMLElement>('[data-layout] > li a')].find((a) =>
        a.textContent?.includes('Comet'),
      ),
    );

    expect(mockTrack.mock.calls).toEqual([
      ['media_opened', { media_type: 'movie', tmdb_id: 5, source: 'library' }],
    ]);
  });
});
