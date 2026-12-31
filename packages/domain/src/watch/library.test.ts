import {
  library,
  LIBRARY_VIEWS,
  type LibraryChoice,
  type MediaType,
  statusOfView,
  type WatchStatus,
} from '@watchline/domain';

interface Over {
  type?: MediaType;
  status?: WatchStatus;
  paused?: boolean;
  rating?: number | null;
  changed?: string;
  released?: string | null;
}

const entry = (title: string, over: Over = {}) => ({
  id: title,
  status: over.status ?? 'watching',
  paused: over.paused ?? false,
  rating: over.rating ?? null,
  updated_at: over.changed ?? '2026-01-01T00:00:00Z',
  media: {
    title,
    media_type: over.type ?? 'tv',
    release_date: over.released === undefined ? '2020-01-01' : over.released,
  },
});

const choice = (over: Partial<LibraryChoice> = {}): LibraryChoice => ({
  view: 'watching',
  filter: 'all',
  sort: 'changed',
  ...over,
});

const titles = (entries: { media: { title: string } }[]) => entries.map((e) => e.media.title);

const SHELF = [
  entry('Watching Series'),
  entry('Watching Movie', { type: 'movie' }),
  entry('Paused Watching', { paused: true }),
  entry('Planned', { status: 'plan_to_watch' }),
  entry('Paused Planned', { status: 'plan_to_watch', paused: true }),
  entry('Done', { status: 'completed' }),
  entry('Gave Up', { status: 'dropped' }),
  entry('Gave Up Paused', { status: 'dropped', paused: true }),
];

const inView = (view: LibraryChoice['view']) =>
  titles(library(SHELF, choice({ view, sort: 'title' }), 'en').entries);

describe('library views', () => {
  it('has six views, Now watching first', () => {
    expect(LIBRARY_VIEWS).toEqual([
      'watching',
      'plan',
      'completed',
      'dropped',
      'paused',
      'everything',
    ]);
  });

  it('Now watching holds Watching entries that are not Paused, Movies included', () => {
    expect(inView('watching')).toEqual(['Watching Movie', 'Watching Series']);
  });

  it('Plan to watch holds Plan to Watch entries that are not Paused', () => {
    expect(inView('plan')).toEqual(['Planned']);
  });

  it('Completed holds the Completed entries', () => {
    expect(inView('completed')).toEqual(['Done']);
  });

  it('Paused holds the Paused entries and leaves out the Dropped ones', () => {
    expect(inView('paused')).toEqual(['Paused Planned', 'Paused Watching']);
  });

  it('Dropped shows only in Dropped and Everything, Paused or not', () => {
    expect(inView('dropped')).toEqual(['Gave Up', 'Gave Up Paused']);
    for (const view of ['watching', 'plan', 'completed', 'paused'] as const) {
      expect(inView(view)).not.toContain('Gave Up Paused');
      expect(inView(view)).not.toContain('Gave Up');
    }
  });

  it('Everything holds every Watch Entry', () => {
    expect(inView('everything')).toHaveLength(SHELF.length);
  });

  it('names the one Status a view holds, and none for Paused and Everything', () => {
    expect(statusOfView('watching')).toBe('watching');
    expect(statusOfView('plan')).toBe('plan_to_watch');
    expect(statusOfView('completed')).toBe('completed');
    expect(statusOfView('dropped')).toBe('dropped');
    expect(statusOfView('paused')).toBeNull();
    expect(statusOfView('everything')).toBeNull();
  });
});

describe('library counts', () => {
  it('counts each view', () => {
    expect(library(SHELF, choice(), 'en').counts).toEqual({
      watching: 2,
      plan: 1,
      completed: 1,
      dropped: 2,
      paused: 2,
      everything: 8,
    });
  });

  it('follows the filter', () => {
    expect(library(SHELF, choice({ filter: 'movie' }), 'en').counts).toEqual({
      watching: 1,
      plan: 0,
      completed: 0,
      dropped: 0,
      paused: 0,
      everything: 1,
    });
  });

  it('counts nothing in an empty Library', () => {
    expect(library([], choice(), 'en')).toEqual({
      entries: [],
      counts: { watching: 0, plan: 0, completed: 0, dropped: 0, paused: 0, everything: 0 },
    });
  });
});

describe('library filter', () => {
  it('shows only Movies or only Series, in any view', () => {
    expect(titles(library(SHELF, choice({ filter: 'movie' }), 'en').entries)).toEqual([
      'Watching Movie',
    ]);
    expect(titles(library(SHELF, choice({ filter: 'tv' }), 'en').entries)).toEqual([
      'Watching Series',
    ]);
    expect(
      titles(library(SHELF, choice({ view: 'everything', filter: 'movie' }), 'en').entries),
    ).toEqual(['Watching Movie']);
  });
});

describe('library sort', () => {
  const sorted = (
    entries: ReturnType<typeof entry>[],
    sort: LibraryChoice['sort'],
    language = 'en',
  ) => titles(library(entries, choice({ view: 'everything', sort }), language).entries);

  it('by last change, newest first, by default', () => {
    const entries = [
      entry('Old', { changed: '2026-01-01T00:00:00Z' }),
      entry('New', { changed: '2026-03-01T00:00:00Z' }),
      entry('Middle', { changed: '2026-02-01T09:30:00Z' }),
    ];
    expect(sorted(entries, 'changed')).toEqual(['New', 'Middle', 'Old']);
  });

  it('by title from A to Z, in the User’s Language', () => {
    const entries = [entry('Zèbre'), entry('été'), entry('Ètre'), entry('apple'), entry('Eve')];
    expect(sorted(entries, 'title', 'fr')).toEqual(['apple', 'été', 'Ètre', 'Eve', 'Zèbre']);
  });

  it('by title with numbers in their order', () => {
    expect(sorted([entry('Part 10'), entry('Part 9')], 'title')).toEqual(['Part 9', 'Part 10']);
  });

  it('by year, newest first, undated last', () => {
    const entries = [
      entry('Undated', { released: null }),
      entry('Older', { released: '1999-05-01' }),
      entry('Newer', { released: '2024-11-30' }),
    ];
    expect(sorted(entries, 'year')).toEqual(['Newer', 'Older', 'Undated']);
  });

  it('by rating, highest first, unrated last', () => {
    const entries = [
      entry('Unrated'),
      entry('Half', { rating: 0.5 }),
      entry('Five', { rating: 5 }),
      entry('Three and a half', { rating: 3.5 }),
    ];
    expect(sorted(entries, 'rating')).toEqual(['Five', 'Three and a half', 'Half', 'Unrated']);
  });

  it('by Status, in the glossary’s order, then last change', () => {
    const entries = [
      entry('Dropped', { status: 'dropped' }),
      entry('Completed', { status: 'completed' }),
      entry('Watching earlier', { changed: '2026-01-01T00:00:00Z' }),
      entry('Watching later', { changed: '2026-02-01T00:00:00Z' }),
      entry('Planned', { status: 'plan_to_watch' }),
    ];
    expect(sorted(entries, 'status')).toEqual([
      'Planned',
      'Watching later',
      'Watching earlier',
      'Completed',
      'Dropped',
    ]);
  });

  it('puts ties in title order', () => {
    const entries = [entry('B', { rating: 4 }), entry('A', { rating: 4 }), entry('C')];
    expect(sorted(entries, 'rating')).toEqual(['A', 'B', 'C']);
    expect(sorted([entry('B'), entry('A')], 'year')).toEqual(['A', 'B']);
  });

  it('keeps every field of the entries it is given', () => {
    const [first] = library([entry('Kept')], choice(), 'en').entries;
    expect(first).toEqual(entry('Kept'));
  });
});
