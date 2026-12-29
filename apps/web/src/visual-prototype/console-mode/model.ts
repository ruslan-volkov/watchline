// PROTOTYPE, throwaway: Console's own logic. Where a Media was opened from, the order of what is
// beside it, and the sorting of the table's columns.
import { createContext, useContext, useSyncExternalStore } from 'react';

import {
  type Entry,
  home,
  inList,
  type Item,
  type ListKey,
  lists,
  nextUp,
  searchTitles,
  statuses,
  total,
  useItems,
} from '../kit';

/** The page beside the Media. `none`: the Media was reached directly and is on no list. */
export type Base = 'home' | 'lists' | 'search' | 'none';
export interface Place {
  base: Base;
  q: Record<string, string>;
  /** The Media in the panel. */
  openId: string | null;
  open: (id: string) => void;
  close: () => void;
  /** Back to where the person was before Media Search. */
  leaveSearch: () => void;
}
/** The look the mode is drawn in. The layout never asks; only the few parts drawn differently do. */
export type Skin = 'matinee' | 'orbit';
export const SkinContext = createContext<Skin>('matinee');
export const useSkin = () => useContext(SkinContext);
export const PlaceContext = createContext<Place | null>(null);
export function usePlace() {
  const place = useContext(PlaceContext);
  if (!place) throw new Error('No PlaceContext');
  return place;
}

export const listOf = (e: Entry): ListKey =>
  (['paused', 'now', 'plan', 'completed', 'dropped'] as const).find((k) => lists[k].has(e)) ??
  'all';
export const listKey = (q: Record<string, string>): ListKey =>
  q.list && q.list in lists ? (q.list as ListKey) : 'now';

export type Column =
  | 'title'
  | 'kind'
  | 'year'
  | 'next'
  | 'progress'
  | 'rating'
  | 'status'
  | 'touched';
/** The direction a first click gives: the useful end first. */
export const columns: Record<Column, { name: string; first: 'asc' | 'desc' }> = {
  title: { name: 'Title', first: 'asc' },
  kind: { name: 'Type', first: 'asc' },
  year: { name: 'Year', first: 'desc' },
  next: { name: 'Next', first: 'asc' },
  progress: { name: 'Progress', first: 'desc' },
  rating: { name: 'Rating', first: 'desc' },
  status: { name: 'Status', first: 'asc' },
  touched: { name: 'Last change', first: 'desc' },
};
export const sortOf = (q: Record<string, string>) => {
  const by: Column = q.sort && q.sort in columns ? (q.sort as Column) : 'touched';
  const dir = q.dir === 'asc' || q.dir === 'desc' ? q.dir : columns[by].first;
  return { by, dir } as const;
};
/** What a row waits on. A Completed or Dropped entry waits on nothing. */
export const waitsOn = (i: Item) =>
  i.entry?.status === 'watching' || i.entry?.status === 'plan_to_watch' ? nextUp(i) : null;
const value = (i: Item, by: Column): string | number | null => {
  if (by === 'title') return i.title;
  if (by === 'kind') return i.kind;
  if (by === 'year') return i.year;
  if (by === 'next') return waitsOn(i)?.days ?? null;
  if (by === 'rating') return i.entry?.rating ?? null;
  if (by === 'status') return i.entry ? statuses.indexOf(i.entry.status) : null;
  if (by === 'progress') return total(i) ? (i.entry?.watched ?? 0) / total(i) : null;
  return i.entry ? -i.entry.touched : null;
};
/** An empty cell is last in both directions. */
function sortRows(rows: Item[], q: Record<string, string>) {
  const { by, dir } = sortOf(q);
  return [...rows].sort((a, b) => {
    const [x, y] = [value(a, by), value(b, by)];
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    const order = typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y);
    return (dir === 'asc' ? order : -order) || a.title.localeCompare(b.title);
  });
}
export const listRows = (all: Item[], q: Record<string, string>) =>
  sortRows(inList(all, listKey(q)), q);

export function agenda(all: Item[]) {
  const { timeline, catchUp, dated } = home(all);
  return {
    out: timeline.filter((d) => d.days <= 0).reverse(),
    next: timeline.filter((d) => d.days > 0),
    catchUp,
    dated: [...dated].sort((a, b) => a.days - b.days),
    isEmpty: !all.some((i) => i.entry && i.entry.status !== 'dropped'),
  };
}

/** Every title beside the panel, in the order it is on screen: what J and K walk through. */
export function useOrder() {
  const { base, q } = usePlace();
  const items = useItems();
  if (base === 'lists') return listRows(items, q).map((i) => i.id);
  if (base === 'search') return searchTitles(items, q.q ?? '').map((i) => i.id);
  if (base === 'none') return [];
  const { out, next, catchUp, dated, isEmpty } = agenda(items);
  if (isEmpty) return searchTitles(items, '').map((i) => i.id);
  return (q.view === 'month' ? dated : [...out, ...next, ...catchUp]).map((d) => d.item.id);
}

const desk = matchMedia('(min-width: 900px)');
export const useDesk = () =>
  useSyncExternalStore(
    (changed) => {
      desk.addEventListener('change', changed);
      return () => desk.removeEventListener('change', changed);
    },
    () => desk.matches,
  );

/** A choice kept in this browser. */
function kept(key: string, first: boolean) {
  let on = first;
  try {
    on = (localStorage.getItem(key) ?? String(first)) === 'true';
  } catch {}
  const listeners = new Set<() => void>();
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  const get = () => on;
  const flip = () => {
    on = !on;
    try {
      localStorage.setItem(key, String(on));
    } catch {}
    for (const l of listeners) l();
  };
  return { get, flip, use: () => useSyncExternalStore(subscribe, get) };
}
export const rail = kept('console-mode-rail', false);
/** Single-key shortcuts can be turned off (WCAG 2.1.4). */
export const shortcuts = kept('console-mode-shortcuts', true);

/** Notes, in memory like the rest. */
const written = new Map<string, string>();
export const notes = {
  get: (id: string) => written.get(id) ?? '',
  set: (id: string, text: string) => void written.set(id, text),
};
