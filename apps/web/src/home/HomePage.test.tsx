/** @jest-environment jsdom */
import { act, type ReactNode, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import {
  useNowWatching,
  useSession,
  useTimelineItems,
  useEntryMutations,
  useRemoveWithUndo,
  useToday,
  useTrack,
  useTrending,
  useWatchEntries,
} from '@watchline/client';
import type { TimelineItem, WatchStatus } from '@watchline/domain';
import { Announcer } from '../announce/Announcer';
import { i18n } from '../i18n/i18n';
import { buttonNamed, loaded } from '../lib/renderFakes';
import { HomePage } from './HomePage';
import type { HomeView } from './homeParams';

const mockTrack = jest.fn();

jest.mock('@watchline/client', () => ({
  useAnalytics: () => mockTrack,
  useSession: jest.fn(),
  useWatchEntries: jest.fn(),
  useTimelineItems: jest.fn(),
  useNowWatching: jest.fn(),
  useToday: jest.fn(),
  useTrending: jest.fn(),
  useTrack: jest.fn(() => ({ add: jest.fn(), setStatus: jest.fn() })),
  useRemoveWithUndo: jest.fn(() => jest.fn()),
  useMarkEpisodes: () => ({ mark: jest.fn(), unmark: jest.fn() }),
  useEntryMutations: jest.fn(() => ({
    update: { mutateAsync: jest.fn() },
    remove: { mutateAsync: jest.fn() },
  })),
}));
jest.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    className,
    'aria-label': label,
    onClick,
  }: {
    children: ReactNode;
    className?: string;
    'aria-label'?: string;
    onClick?: () => void;
  }) => (
    <a
      href="/media"
      className={className}
      aria-label={label}
      onClick={(event) => {
        event.preventDefault();
        onClick?.();
      }}
    >
      {children}
    </a>
  ),
}));

const TODAY = '2026-12-15';
const pending = { isPending: true, isError: false, data: undefined, refetch: jest.fn() };

let n = 0;
const item = (
  title: string,
  date: string | null,
  over: Partial<TimelineItem> = {},
): TimelineItem => {
  n += 1;
  return {
    entryId: `entry-${n}`,
    mediaId: `media-${n}`,
    tmdbId: n,
    mediaType: 'movie',
    title,
    posterPath: null,
    backdropPath: null,
    kind: 'release',
    date,
    episode: null,
    ...over,
  };
};
const episode = (title: string, date: string | null, season: number, number: number) =>
  item(title, date, {
    kind: 'episode',
    mediaType: 'tv',
    episode: { seasonNumber: season, episodeNumber: number, title: 'The Shore' },
  });
const entry = (status: WatchStatus) => ({
  id: `e-${status}`,
  media_id: 'media-0',
  media: { media_type: 'tv', tmdb_id: 9 },
  status,
  paused: false,
});

let root: Root;

function given(items: TimelineItem[], cards: unknown[] = []) {
  jest.mocked(useTimelineItems).mockReturnValue(loaded(items) as never);
  jest.mocked(useNowWatching).mockReturnValue({ cards, isLoading: false } as never);
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  mockTrack.mockClear();
  jest.mocked(useSession).mockReturnValue({ userId: 'user-1' } as never);
  jest.mocked(useToday).mockReturnValue(TODAY);
  jest.mocked(useWatchEntries).mockReturnValue(loaded([entry('watching')]) as never);
  jest.mocked(useTrending).mockReturnValue(pending as never);
  given([]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

function Home({ initial }: { initial: HomeView }) {
  const [view, setView] = useState(initial);
  return <HomePage view={view} onView={setView} />;
}

async function show(view: HomeView = 'list') {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <Home initial={view} />
        <Announcer />
      </I18nextProvider>,
    ),
  );
}

const announced = () => document.querySelector('[role="status"]')?.textContent;
const page = () => document.body.textContent ?? '';
const headings = (level: number) =>
  [...document.querySelectorAll(`h${level}`)].map((h) => h.textContent);
const button = buttonNamed;
const section = (name: string) =>
  [...document.querySelectorAll('section, aside')].find((s) =>
    s.querySelector('h2')?.textContent?.startsWith(name),
  );

describe('an empty Home', () => {
  it.each([
    ['a visitor with no session', () => jest.mocked(useSession).mockReturnValue(null)],
    [
      'a User with no entries',
      () => jest.mocked(useWatchEntries).mockReturnValue(loaded([]) as never),
    ],
    [
      'a User whose every entry is Dropped',
      () => jest.mocked(useWatchEntries).mockReturnValue(loaded([entry('dropped')]) as never),
    ],
  ])('invites %s to add something, over Trending', async (_who, arrange) => {
    arrange();
    await show();

    expect(headings(1)).toEqual(['Trending this week']);
    expect(page()).toContain('Add what you’re watching, and this page fills with what’s next.');
    expect(announced()).toBe('Add what you’re watching, and this page fills with what’s next.');
    expect(document.querySelectorAll('[data-skeleton]').length).toBeGreaterThan(0);
  });
});

describe('Home while it loads or fails', () => {
  it('announces its loading', async () => {
    jest.mocked(useTimelineItems).mockReturnValue(pending as never);
    await show();

    expect(announced()).toBe('Loading your Home…');
    expect(headings(1)).toEqual(['Today']);
  });

  it('says it failed, with a way to try again', async () => {
    const failed = { isPending: false, isError: true, data: undefined, refetch: jest.fn() };
    jest.mocked(useTimelineItems).mockReturnValue(failed as never);
    await show();

    const alert = document.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Your Home couldn’t be loaded.');
    await act(async () => alert?.querySelector('button')?.click());
    expect(failed.refetch).toHaveBeenCalled();
  });
});

describe('Home as a list', () => {
  it('shows what is out today as cards, with Season Progress and its text', async () => {
    const tide = episode('High Tide', TODAY, 1, 4);
    given(
      [tide, item('Comet', TODAY)],
      [{ entry: { media_id: tide.mediaId }, seasonProgress: { season: 1, watched: 3, total: 8 } }],
    );
    await show();

    expect(headings(1)).toEqual(['Today2, 2 out today']);
    const cards = [...document.querySelectorAll('[data-today-card]')];
    expect(cards.map((card) => card.querySelector('a')?.getAttribute('aria-label'))).toEqual([
      'Comet, Out today',
      'High Tide, S1E4 airs today',
    ]);
    const dots = cards[1].querySelector('[role="img"]');
    expect(dots?.getAttribute('aria-label')).toBe('Season 1: 3 of 8 episodes watched');
    expect(cards[1].textContent).toContain('3/8');
    expect(cards[0].querySelector('[role="img"]')).toBeNull();
  });

  it('folds Today past six titles behind "Show all"', async () => {
    given(['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((title) => item(title, TODAY)));
    await show();

    expect(document.querySelectorAll('[data-today-card]')).toHaveLength(6);
    await act(async () => button('Show all 7 out today')?.click());
    expect(document.querySelectorAll('[data-today-card]')).toHaveLength(7);
  });

  it('says when nothing is out today, and names what comes next', async () => {
    given([item('Dune', '2026-12-14'), item('Comet', '2026-12-17')]);
    await show();

    expect(page()).toContain('Nothing new is out today. Next: Comet, Thursday, December 17.');
    expect(headings(2)).toEqual(['Out now1, 1 title', 'Coming up1, 1 title']);
  });

  it('writes a date once on the rail, with its count, and calls the rest "Also out now"', async () => {
    given([item('Ash', '2026-12-13'), item('Bay', '2026-12-13'), item('Now', TODAY)]);
    await show();

    expect(headings(2)).toContain('Also out now2, 2 titles');
    expect(headings(3)).toEqual(['2 days agoSunday, December 13, 2 titles']);
  });

  it('puts dates past the next 14 days under "Later", as posters', async () => {
    given([item('Soon', '2026-12-20'), item('Far', '2027-02-01')]);
    await show();

    const coming = section('Coming up');
    expect(coming?.textContent).toContain('In 5 days');
    expect(coming?.textContent).toContain('Later1 more');
    expect(coming?.querySelector('[aria-label="Far, Movie · date not announced"]')).toBeNull();
    expect(
      [...(coming?.querySelectorAll('a') ?? [])].map((a) => a.getAttribute('aria-label')),
    ).toContain('Far, Out in 7 weeks, February 1');
  });

  it('keeps undated titles in a closed section with their count, rows linking with no Mark', async () => {
    given([item('Comet', '2026-12-17'), item('Mist', null), episode('Fog', null, 2, 1)]);
    await show();

    const toggle = button('▸Not dated yet2, 2 titles');
    expect(toggle?.getAttribute('aria-expanded')).toBe('false');
    expect(page()).not.toContain('Mist');
    await act(async () => toggle?.click());
    const rows = document.getElementById(toggle?.getAttribute('aria-controls') ?? '');
    expect(rows?.textContent).toContain('Movie · date not announced');
    expect(rows?.textContent).toContain('S2E1 · date not announced');
    expect(rows?.querySelectorAll('a')).toHaveLength(2);
    expect(rows?.querySelectorAll('button')).toHaveLength(0);
  });

  it('has no undated section when nothing is undated', async () => {
    given([item('Comet', '2026-12-17')]);
    await show();

    expect(page()).not.toContain('Not dated yet');
  });

  it('shows only the closed undated section when nothing else is there', async () => {
    given([item('Mist', null)]);
    await show();

    expect(headings(1)).toEqual(['Today']);
    expect(headings(2)).toEqual(['▸Not dated yet1, 1 title']);
    expect(page()).not.toContain('Coming up');
    expect(button('▸Not dated yet1, 1 title')?.getAttribute('aria-expanded')).toBe('false');
    expect(page()).not.toContain('Nothing new is out today');
  });

  it('shows four titles of Catch-up and "Show all"', async () => {
    given(['A', 'B', 'C', 'D', 'E'].map((title) => item(title, '2026-10-01')));
    await show();

    const catchUp = section('Catch up');
    expect(catchUp?.querySelectorAll('li')).toHaveLength(4);
    await act(async () => button('Show all 5')?.click());
    expect(catchUp?.querySelectorAll('li')).toHaveLength(5);
  });
  it('offers the round Mark only on what is out, named by its words', async () => {
    given([
      episode('High Tide', TODAY, 1, 4),
      item('Dune', '2026-12-10'),
      item('Ash', '2026-10-01'),
      episode('Fog', '2026-10-02', 3, 2),
      item('Comet', '2026-12-17'),
      item('Mist', null),
    ]);
    await show();

    const marks = (where: Element | null | undefined) =>
      [...(where?.querySelectorAll('button[aria-label^="Mark"]') ?? [])].map((b) =>
        b.getAttribute('aria-label'),
      );
    expect(marks(document.querySelector('[data-today-card]'))).toEqual(['Mark S1 E4']);
    expect(marks(section('Also out now'))).toEqual(['Mark as watched']);
    expect(marks(section('Catch up'))).toEqual(['Mark as watched', 'Mark S3 E2']);
    expect(marks(section('Coming up'))).toEqual([]);
  });
});

describe('Home by month', () => {
  const yearLine = () => document.querySelector('[data-year-line]');
  const shelves = () => document.querySelector('[data-shelves]');
  const pressed = () =>
    [...document.querySelectorAll('fieldset button[aria-pressed="true"]')].map(
      (b) => b.textContent,
    );
  const links = (where: Element | null | undefined) =>
    [...(where?.querySelectorAll('a') ?? [])].map((a) => a.getAttribute('aria-label'));

  it('switches from the list to months and back, saying which is shown', async () => {
    given([item('Comet', '2026-12-17'), item('Ash', '2026-10-01'), item('Mist', null)]);
    await show();

    expect(document.querySelector('fieldset legend')?.textContent).toBe('Show Home as');
    expect(pressed()).toEqual(['List']);
    const months = button('Months');
    months?.focus();
    await act(async () => months?.click());

    expect(pressed()).toEqual(['Months']);
    expect(headings(1)).toEqual(['Month by month2, 2 titles']);
    expect(announced()).toBe('Home by month');
    expect(document.activeElement).toBe(months);
    expect(page()).not.toContain('Catch up');
    expect(page()).not.toContain('Not dated yet');
    expect(page()).not.toContain('Mist');

    await act(async () => button('List')?.click());
    expect(headings(1)).toEqual(['Today']);
    expect(announced()).toBe('Home as a list');
  });

  it('lays twelve months on the year line from last month, posters hanging under them', async () => {
    given([
      item('Comet', '2026-12-17'),
      episode('High Tide', '2027-02-03', 2, 1),
      item('Ash', '2026-10-01'),
    ]);
    await show('month');

    const months = [...(yearLine()?.querySelectorAll('h2') ?? [])];
    expect(months).toHaveLength(12);
    expect(months[0].textContent).toContain('November 2026');
    expect(months[11].textContent).toContain('October 2027');
    expect(months[1].textContent).toContain('December 2026, 1 title');
    expect(links(yearLine())).toEqual(['Comet, Movie, December 17', 'High Tide, S2E1, February 3']);
    expect(yearLine()?.querySelectorAll('button[aria-label^="Mark"]')).toHaveLength(0);
  });

  it('puts several titles on one date in one group with their count', async () => {
    given([item('Comet', '2026-12-20'), item('Ash', '2026-12-20'), item('Bay', '2026-12-21')]);
    await show('month');

    const groups = [...(yearLine()?.querySelectorAll('ul[aria-label]') ?? [])];
    expect(groups.map((g) => g.getAttribute('aria-label'))).toEqual(['December 20, 2 titles']);
    expect(links(groups[0])).toEqual(['Ash, Movie, December 20', 'Comet, Movie, December 20']);
  });

  it('moves the year line six months at a time and says where it is', async () => {
    given([item('Ash', '2026-10-01')]);
    await show('month');

    await act(async () => button('Six months on')?.click());
    expect(yearLine()?.querySelector('h2')?.textContent).toContain('May 2027');
    expect(announced()).toBe('May 2027 to April 2028');
    await act(async () => button('Six months back')?.click());
    await act(async () => button('Six months back')?.click());
    expect(yearLine()?.querySelector('h2')?.textContent).toContain('May 2026');
    expect(links(yearLine())).toEqual(['Ash, Movie, October 1']);
  });

  it('shelves the months with titles on a phone, the earlier ones behind a button', async () => {
    given([item('Ash', '2026-10-01'), item('Comet', '2026-12-17'), item('Bay', '2027-04-02')]);
    await show('month');

    const shelf = () => [...(shelves()?.querySelectorAll('h2') ?? [])].map((h) => h.textContent);
    expect(shelf()).toEqual(['December 2026, 1 title', 'April 2027, 1 title']);
    const earlier = button('Show 1 earlier month');
    expect(earlier?.getAttribute('aria-expanded')).toBe('false');
    await act(async () => earlier?.click());
    expect(shelf()).toEqual([
      'October 2026, 1 title',
      'December 2026, 1 title',
      'April 2027, 1 title',
    ]);
    expect(button('Hide earlier months')?.getAttribute('aria-expanded')).toBe('true');
  });

  it('says so when no title has a date', async () => {
    given([item('Mist', null)]);
    await show('month');

    expect(page()).toContain('Nothing on your lists has a date yet.');
    expect(yearLine()).toBeNull();
    expect(shelves()).toBeNull();
  });

  it('writes its texts in French too', async () => {
    await i18n.changeLanguage('fr');
    given([item('Ash', '2026-10-01'), item('Comet', '2026-12-20'), item('Bay', '2026-12-20')]);
    await show('month');

    expect(headings(1)).toEqual(['Mois par mois3, 3 titres']);
    expect(button('Mois')?.getAttribute('aria-pressed')).toBe('true');
    expect(button('Voir 1 mois précédent')).toBeDefined();
    expect(button('Six mois plus tard')).toBeDefined();
    expect(
      [...(yearLine()?.querySelectorAll('ul[aria-label]') ?? [])].map((g) =>
        g.getAttribute('aria-label'),
      ),
    ).toEqual(['20 décembre, 2 titres']);
  });
});

describe('Home’s usage events', () => {
  it('gives Home’s actions the source home, and Trending’s on an empty Home trending', async () => {
    for (const hook of [useTrack, useEntryMutations, useRemoveWithUndo])
      jest.mocked(hook).mockClear();
    given([item('Comet', TODAY)]);
    await show();
    await show('month');
    jest.mocked(useSession).mockReturnValue(null);
    jest
      .mocked(useTrending)
      .mockReturnValue(
        loaded([
          { tmdbId: 7, mediaType: 'tv', title: 'High Tide', posterPath: null, releaseDate: null },
        ]) as never,
      );
    await show();

    const sources = [useTrack, useEntryMutations, useRemoveWithUndo].flatMap((hook) =>
      jest.mocked(hook).mock.calls.map(([source]) => source),
    );
    expect(new Set(sources)).toEqual(new Set(['home', 'trending']));
  });

  it('sends nothing for the view the address opens on', async () => {
    given([item('Comet', '2026-12-17')]);
    await show('month');

    expect(mockTrack).not.toHaveBeenCalled();
  });

  it('sends each view someone switches to, and nothing for the one already shown', async () => {
    given([item('Comet', '2026-12-17')]);
    await show();

    await act(async () => button('List')?.click());
    await act(async () => button('Months')?.click());
    await act(async () => button('List')?.click());

    expect(mockTrack.mock.calls).toEqual([
      ['view_changed', { page: 'home', view: 'month' }],
      ['view_changed', { page: 'home', view: 'list' }],
    ]);
  });

  it('sends a title opened from Home with its source, and no title', async () => {
    given([item('Comet', TODAY)]);
    await show();

    await act(async () =>
      document.querySelector<HTMLElement>('[data-today-card] a[aria-label^="Comet"]')?.click(),
    );

    expect(mockTrack.mock.calls).toEqual([
      ['media_opened', expect.objectContaining({ media_type: 'movie', source: 'home' })],
    ]);
    expect(JSON.stringify(mockTrack.mock.calls)).not.toContain('Comet');
  });

  it('sends a title opened from Trending on an empty Home with source trending', async () => {
    jest.mocked(useSession).mockReturnValue(null);
    jest
      .mocked(useTrending)
      .mockReturnValue(
        loaded([
          { tmdbId: 7, mediaType: 'tv', title: 'High Tide', posterPath: null, releaseDate: null },
        ]) as never,
      );
    await show();

    await act(async () =>
      [...document.querySelectorAll<HTMLElement>('a')]
        .find((link) => link.textContent?.includes('High Tide'))
        ?.click(),
    );

    expect(mockTrack.mock.calls).toEqual([
      ['media_opened', { media_type: 'tv', tmdb_id: 7, source: 'trending' }],
    ]);
  });
});
