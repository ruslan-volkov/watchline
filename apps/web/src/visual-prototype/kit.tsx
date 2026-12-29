// PROTOTYPE, throwaway: issue #459. What every visual direction shares: the made-up data, the
// address, the actions and the logo's geometry. Nothing here has a look; each direction draws its own.
import { useHome as useHomeParts, useItems, useNav } from '../structure-prototype/parts';
import {
  type Entry,
  episodeAt,
  type Item,
  type Status,
  statusNames,
  store,
  total,
} from '../structure-prototype/store';

export { useMenu } from '../lib/useMenu';
export { type Nav, NavContext, type Place, useItems, useNav } from '../structure-prototype/parts';
export * from '../structure-prototype/store';

/** `timeline` (from 14 days ago on, soonest first), `catchUp` (older), `dated` (both), `isEmpty`. */
export const useHome = useHomeParts;

/** The Media the address names (`q.id`), or the first one. */
export function useMediaItem() {
  const { q } = useNav();
  const items = useItems();
  return items.find((i) => i.id === q.id) ?? items[0];
}

/** The six views of `/lists`, in the agreed order. `q.list` holds the key; `now` opens first. */
export const lists = {
  now: { name: 'Now watching', has: (e: Entry) => e.status === 'watching' && !e.paused },
  plan: { name: 'Plan to watch', has: (e: Entry) => e.status === 'plan_to_watch' && !e.paused },
  completed: { name: 'Completed', has: (e: Entry) => e.status === 'completed' },
  dropped: { name: 'Dropped', has: (e: Entry) => e.status === 'dropped' },
  paused: { name: 'Paused', has: (e: Entry) => e.paused && e.status !== 'dropped' },
  all: { name: 'Everything', has: (_: Entry) => true },
} as const;
export type ListKey = keyof typeof lists;
export const listKeys = Object.keys(lists) as ListKey[];
export const inList = (all: Item[], key: ListKey) =>
  all.filter((i) => i.entry && lists[key].has(i.entry));

/** The Library's counters, over every entry that isn't Dropped. */
export function counters(all: Item[]) {
  const kept = all.filter((i) => i.entry && i.entry.status !== 'dropped');
  const rated = kept.flatMap((i) => (i.entry?.rating ? [i.entry.rating] : []));
  return {
    movies: kept.filter((i) => i.kind === 'Movie' && i.entry?.status === 'completed').length,
    series: kept.filter((i) => i.kind === 'Series' && (i.entry?.watched ?? 0) > 0).length,
    episodes: kept.reduce((n, i) => n + (i.entry?.watched ?? 0), 0),
    averageRating: rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null,
  };
}

/** The two counts the navigation shows, on Friends and on Recommendations. */
export const navCounts = { friends: 2, recommendations: 3 };
export const person = { username: 'camille', initial: 'C' };

/** Media Search over the 61 titles; with no query, this week's Trending. */
export function searchTitles(all: Item[], query: string) {
  const text = query.trim().toLowerCase();
  if (text) return all.filter((i) => i.title.toLowerCase().includes(text));
  return [
    'sinners',
    'the-pitt',
    'one-battle-after-another',
    'adolescence',
    'anora',
    'severance',
    'dune-part-three',
    'silo',
  ].flatMap((id) => all.filter((i) => i.id === id));
}

/** "Series · 2022 · 2 seasons · Running" */
export const facts = (i: Item) =>
  [
    i.kind,
    i.year,
    i.minutes ? `${Math.floor(i.minutes / 60)}h ${i.minutes % 60}m` : null,
    i.seasons.length ? `${i.seasons.length} season${i.seasons.length > 1 ? 's' : ''}` : null,
    i.run,
  ].filter(Boolean) as (string | number)[];

/** Has the Movie come out, or has every Episode aired? Before that, Completed can't be chosen. */
export const canComplete = (i: Item) =>
  i.kind === 'Movie' ? (i.outIn ?? 0) <= 0 : (i.outIn ?? 0) + 7 * (total(i) - 1 - i.anchor) <= 0;

/** Every change a person can make to an entry. A Remove always offers Undo in the toast. */
export function useEntry(item: Item) {
  const { toast } = useNav();
  const before = item.entry;
  const undo = () => store.change(item.id, before);
  return {
    /** Also adds the Media when it has no entry yet. */
    setStatus(status: Status) {
      const watched = status === 'completed' ? total(item) : (before?.watched ?? 0);
      store.change(item.id, { status, watched });
      if (!before) toast(`${item.title} added as ${statusNames[status]}`);
    },
    /** The Mark button: the next Episode of a Series, or a Movie as watched. */
    mark() {
      if (!before) return;
      const next = episodeAt(item, before.watched);
      if (item.kind === 'Movie') {
        store.change(item.id, { status: 'completed' });
        toast(`${item.title} is Completed`, undo);
      } else if (next) {
        const watched = before.watched + 1;
        store.change(item.id, {
          status: watched === total(item) ? 'completed' : 'watching',
          watched,
        });
        toast(`${item.title} ${next.code} marked`, undo);
      }
    },
    /** An Episode's checkbox: checking one checks the earlier ones, unchecking unchecks the later. */
    checkEpisode(index: number) {
      const watched = before?.watched ?? 0;
      const next = index < watched ? index : index + 1;
      store.change(item.id, {
        watched: next,
        status: next === total(item) ? 'completed' : 'watching',
      });
      if (Math.abs(next - watched) > 1)
        toast('The earlier ones changed too (the app would ask first)', undo);
    },
    /** 1 to 5; the same star again gives the half below it. */
    rate(stars: number) {
      store.change(item.id, { rating: before?.rating === stars ? stars - 0.5 : stars });
    },
    togglePaused() {
      if (before) store.change(item.id, { paused: !before.paused });
    },
    remove() {
      store.change(item.id, null);
      toast(`${item.title} removed from your lists`, undo);
    },
  };
}

/** The logo's own colours (brand/README.md). */
export const brand = {
  aubergine: '#2B1433',
  deepAubergine: '#1A0B20',
  yellow: '#F5C518',
  raspberry: '#E0457B',
  amber: '#FEA121',
  pink: '#F9318D',
  nearBlack: '#141210',
  cream: '#FBFAF8',
  /** The fading arm on aubergine and dark grounds, outermost dot first. */
  fadeOnDark: [
    '#F5C518',
    '#F8B91B',
    '#FBAD1E',
    '#FEA121',
    '#FD853C',
    '#FC6957',
    '#FA4D72',
    '#F9318D',
  ],
  /** The fading arm on light grounds, outermost dot first. */
  fadeOnLight: [
    '#DF7B00',
    '#E4730B',
    '#E96C15',
    '#EE6420',
    '#F1573B',
    '#F44A56',
    '#F63E72',
    '#F9318D',
  ],
} as const;

/** The mark's sixteen dots (brand/symbol-eight.svg): arm 0 fades, arm 1 is raspberry; step 0 is outermost. */
export const spiral = {
  width: 78.42,
  height: 54.53,
  dots: [
    [68.92, 23.09, 9.0],
    [57.19, 9.9, 7.5],
    [42.83, 6.75, 6.25],
    [31.6, 11.66, 5.21],
    [26.43, 20.47, 4.34],
    [27.27, 28.94, 3.62],
    [31.98, 34.25, 3.01],
    [37.75, 35.51, 2.51],
    [9.5, 31.44, 9.0],
    [21.22, 44.63, 7.5],
    [35.59, 47.78, 6.25],
    [46.82, 42.87, 5.21],
    [51.98, 34.06, 4.34],
    [51.15, 25.59, 3.62],
    [46.44, 20.29, 3.01],
    [40.66, 19.02, 2.51],
  ].map(([cx, cy, r], n) => ({ cx, cy, r, arm: n < 8 ? 0 : 1, step: n % 8 })),
};

/** The mark alone, drawn from `spiral`. Decorative unless given a `title`. */
export function Mark({
  ground = 'dark',
  className,
  title,
}: {
  ground?: 'dark' | 'light';
  className?: string;
  title?: string;
}) {
  const fade = ground === 'dark' ? brand.fadeOnDark : brand.fadeOnLight;
  return (
    <svg
      viewBox={`0 0 ${spiral.width} ${spiral.height}`}
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
    >
      {title ? <title>{title}</title> : null}
      {spiral.dots.map((d) => (
        <circle
          key={`${d.arm}-${d.step}`}
          cx={d.cx}
          cy={d.cy}
          r={d.r}
          fill={d.arm ? brand.raspberry : fade[d.step]}
        />
      ))}
    </svg>
  );
}

/** The written logo and the word alone, as files in `/public`. Never set the name as live text. */
export const logoFiles = {
  onDark: '/logo-on-dark-transparent.svg',
  onDarkSmall: '/logo-on-dark-transparent-small.svg',
  onLight: '/logo-on-light-amber.svg',
  onLightSmall: '/logo-on-light-amber-small.svg',
  wordYellow: '/proto-brand/wordmark-yellow.svg',
  wordAubergine: '/proto-brand/wordmark-aubergine.svg',
  logoOnLightTile: '/proto-brand/logo-on-light-tile.svg',
  tile: '/favicon.svg',
};
