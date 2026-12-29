// PROTOTYPE, throwaway: made-up lists for issue #458. Posters, synopses and episode names are real;
// Statuses, Marks, Ratings and every date near today are invented. Kept in memory: a reload resets it.
import catalogue from './catalogue.json';

export type Status = 'plan_to_watch' | 'watching' | 'completed' | 'dropped';
export const statusNames: Record<Status, string> = {
  plan_to_watch: 'Plan to watch',
  watching: 'Watching',
  completed: 'Completed',
  dropped: 'Dropped',
};
export const statuses = Object.keys(statusNames) as Status[];

export interface Media {
  id: string;
  title: string;
  kind: 'Movie' | 'Series';
  year: number;
  run?: string;
  minutes?: number | null;
  poster: string | null;
  genres: string[];
  overview: string;
  seasons: string[][];
  /** Days from today to the Release Date, the Premiere, or the Next Episode at the start. */
  outIn: number | null;
  /** The Episode `outIn` is about; the others air a week apart. */
  anchor: number;
}
export interface Entry {
  status: Status;
  paused: boolean;
  rating: number | null;
  watched: number;
  /** Days since the last change. */
  touched: number;
}
export type Item = Media & { entry: Entry | null };

// status, days since touched, rating, watched Episodes, days to the next date, paused
// Three Series have an Episode out today (Slow Horses, The Pitt, The Last of Us), two in 4 days.
type Seed = [Status, number, number?, number?, number?, boolean?];
const seeds: Record<string, Seed> = {
  Severance: ['watching', 1, 5, 14, 4],
  'The Bear': ['watching', 3, 4, 31, 4],
  'Slow Horses': ['watching', 0, 0, 34, 0],
  Andor: ['watching', 9, 4.5, 12, -240],
  Shōgun: ['watching', 16, 0, 3, -600],
  Silo: ['watching', 2, 4, 29, 1],
  Hacks: ['watching', 6, 4, 44, -3],
  'The Pitt': ['watching', 5, 0, 30, 0],
  'The Last of Us': ['watching', 7, 4.5, 11, 0],
  Foundation: ['watching', 60, 3, 13, -500, true],
  Pachinko: ['plan_to_watch', 20, 0, 0, -1700],
  'Blue Eye Samurai': ['plan_to_watch', 31, 0, 0, -1100],
  Ripley: ['plan_to_watch', 44, 0, 0, -900],
  'Twin Peaks': ['plan_to_watch', 120, 0, 0, -9000, true],
  'Perfect Days': ['plan_to_watch', 4, 0, 0, -1000],
  'The Zone of Interest': ['plan_to_watch', 12, 0, 0, -1050],
  'Anatomy of a Fall': ['plan_to_watch', 15, 0, 0, -1200],
  'The Boy and the Heron': ['plan_to_watch', 27, 0, 0, -1150],
  'Drive My Car': ['plan_to_watch', 70, 0, 0, -1900],
  'Memories of Murder': ['plan_to_watch', 90, 0, 0, -8600],
  Flow: ['plan_to_watch', 33, 0, 0, -700],
  'Dune: Part Three': ['plan_to_watch', 48, 0, 0, -11],
  'The Batman: Part II': ['plan_to_watch', 50, 0, 0, 276],
  'The Brutalist': ['plan_to_watch', 66, 0, 0, -730],
  'Avengers: Doomsday': ['plan_to_watch', 45, 0, 0, -11],
  'Ice Age: Boiling Point': ['plan_to_watch', 52, 0, 0, 38],
  'Godzilla x Kong: Supernova': ['plan_to_watch', 53, 0, 0, 87],
  'The Legend of Zelda': ['plan_to_watch', 54, 0, 0, 129],
  'Spider-Man: Beyond the Spider-Verse': ['plan_to_watch', 56, 0, 0, 171],
  'Shrek 5': ['plan_to_watch', 57, 0, 0, 183],
  'Frozen 3': ['plan_to_watch', 58, 0, 0, 330],
  'Avengers: Secret Wars': ['plan_to_watch', 59, 0, 0, 353],
  'Past Lives': ['completed', 18, 4.5],
  Aftersun: ['completed', 40, 5],
  Oppenheimer: ['completed', 95, 4],
  Parasite: ['completed', 200, 5],
  'Portrait of a Lady on Fire': ['completed', 210, 5],
  'Mad Max: Fury Road': ['completed', 230, 4.5],
  Arrival: ['completed', 260, 4.5],
  Moonlight: ['completed', 300, 4],
  'Everything Everywhere All at Once': ['completed', 310, 3.5],
  'Spirited Away': ['completed', 330, 5],
  Whiplash: ['completed', 340],
  'Dune: Part Two': ['completed', 55, 4],
  Conclave: ['completed', 80, 3.5],
  Chernobyl: ['completed', 150, 5, 5],
  Arcane: ['completed', 160, 4.5, 18],
  Succession: ['completed', 180, 5, 39],
  Fleabag: ['completed', 240, 5, 12],
  'The Leftovers': ['completed', 280, 4.5, 28],
  'Mare of Easttown': ['completed', 290, 4, 7],
  Dark: ['completed', 350, 4, 26],
  Watchmen: ['completed', 360, 0, 9],
  'The Idol': ['dropped', 170, 1, 2],
  Westworld: ['dropped', 220, 2.5, 21],
  Megalopolis: ['dropped', 100, 1.5],
};

const items: Item[] = (catalogue as Omit<Media, 'id' | 'outIn' | 'anchor'>[]).map((m) => {
  const seed = seeds[m.title];
  const [status, touched, rating, watched, outIn, paused] = seed ?? [];
  return {
    ...m,
    seasons: m.seasons ?? [],
    id: m.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-'),
    outIn: outIn ?? -((2026 - m.year) * 365 + 100),
    anchor: status === 'watching' ? (watched ?? 0) : 0,
    entry: status
      ? {
          status,
          touched: touched ?? 0,
          rating: rating || null,
          watched: watched ?? 0,
          paused: !!paused,
        }
      : null,
  };
});

export const total = (m: Media) => m.seasons.flat().length;
/** Days from today to an Episode's Air Date. */
export const airsIn = (m: Media, index: number) => (m.outIn ?? 0) + 7 * (index - m.anchor);
export const isAired = (m: Media, index: number) => airsIn(m, index) <= 0;
export const allAired = (m: Media) => isAired(m, total(m) - 1);
export function episodeAt(m: Media, index: number) {
  let left = index;
  for (const [s, season] of m.seasons.entries()) {
    if (left < season.length) return { code: `S${s + 1} E${left + 1}`, name: season[left] };
    left -= season.length;
  }
  return null;
}

const day = 86_400_000;
export const dateIn = (days: number) => new Date(Date.now() + days * day);
export const dateText = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(Math.abs(days) > 300 ? { year: 'numeric' } : {}),
  });
export const whenText = (days: number) =>
  days === 0
    ? 'Today'
    : days === 1
      ? 'Tomorrow'
      : days === -1
        ? 'Yesterday'
        : days > 0
          ? `In ${days} days`
          : `${-days} days ago`;
export const touchedText = (days: number) => (days < 14 ? whenText(-days) : dateText(-days));

/** What the entry waits on: its Next Episode, Release Date or Premiere. */
export function nextUp(i: Item) {
  if (!i.entry) return null;
  if (i.kind === 'Movie') return { line: 'Movie', days: i.outIn ?? 0 };
  const next = episodeAt(i, i.entry.watched);
  if (!next) return null;
  return i.entry.status === 'plan_to_watch'
    ? { line: i.outIn && i.outIn > 0 ? 'Premiere' : 'Series', days: i.outIn ?? 0 }
    : { line: `${next.code} · ${next.name}`, days: airsIn(i, i.entry.watched) };
}

export type Dated = { item: Item; line: string; days: number };
/** The phone's rules: Timeline from 14 days ago on, Catch-up before that (timeline.ts). */
export function home(all: Item[]) {
  const dated: Dated[] = all
    .filter(
      ({ entry }) =>
        entry && !entry.paused && (entry.status === 'watching' || entry.status === 'plan_to_watch'),
    )
    .flatMap((item) => {
      const next = nextUp(item);
      return next ? [{ item, ...next }] : [];
    });
  const started = (d: Dated) => d.item.entry?.status === 'watching';
  return {
    catchUp: dated
      .filter((d) => d.days < -14)
      .sort(
        (a, b) =>
          Number(started(b)) - Number(started(a)) ||
          (a.item.entry?.touched ?? 0) - (b.item.entry?.touched ?? 0),
      ),
    timeline: dated.filter((d) => d.days >= -14).sort((a, b) => a.days - b.days),
    dated,
  };
}

export const views = {
  all: { name: 'All', has: () => true },
  watching: { name: 'Watching', has: (e: Entry) => e.status === 'watching' },
  plan_to_watch: { name: 'Plan to watch', has: (e: Entry) => e.status === 'plan_to_watch' },
  completed: { name: 'Completed', has: (e: Entry) => e.status === 'completed' },
  dropped: { name: 'Dropped', has: (e: Entry) => e.status === 'dropped' },
  paused: { name: 'Paused', has: (e: Entry) => e.paused && e.status !== 'dropped' },
} as const;
export type View = keyof typeof views;
export const viewKeys = Object.keys(views) as View[];
export const tracked = (all: Item[]) => all.filter((i) => i.entry);
export const inView = (all: Item[], view: View) =>
  all.filter((i) => i.entry && views[view].has(i.entry));
export const active = (all: Item[], status: Status) =>
  all.filter((i) => i.entry?.status === status && !i.entry.paused);

export const sorts = {
  touched: 'Last change',
  title: 'Title',
  year: 'Year',
  rating: 'Rating',
  status: 'Status',
  progress: 'Progress',
} as const;
export type Sort = keyof typeof sorts;
const value = (i: Item, sort: Sort): string | number => {
  if (sort === 'title') return i.title;
  if (sort === 'year') return -i.year;
  if (sort === 'rating') return -(i.entry?.rating ?? 0);
  if (sort === 'status') return statuses.indexOf(i.entry?.status ?? 'dropped');
  if (sort === 'progress') return total(i) ? -(i.entry?.watched ?? 0) / total(i) : 1;
  return i.entry?.touched ?? 0;
};
export const sorted = (list: Item[], sort: Sort, reversed = false) =>
  [...list].sort((a, b) => {
    const [x, y] = [value(a, sort), value(b, sort)];
    const order = typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y);
    return reversed ? -order : order;
  });

let state = items;
const listeners = new Set<() => void>();
export const store = {
  get: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  set(next: Item[]) {
    state = next;
    for (const l of listeners) l();
  },
  change(id: string, change: Partial<Entry> | null) {
    store.set(
      state.map((i) =>
        i.id !== id
          ? i
          : {
              ...i,
              entry: change && {
                ...(i.entry ?? {
                  status: 'plan_to_watch',
                  paused: false,
                  rating: null,
                  watched: 0,
                }),
                touched: 0,
                ...change,
              },
            },
      ),
    );
  },
  empty: () => store.set(items.map((i) => ({ ...i, entry: null }))),
  fill: () => store.set(items),
};
