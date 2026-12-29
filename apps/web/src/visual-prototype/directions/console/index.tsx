// PROTOTYPE, throwaway: the "console" direction of issue #459.
// The idea: the brand recedes into exact details and the person's lists are the interface. Yellow means
// "you are here" or "do this" and nothing else; raspberry is only the two counts.
//
// 1. Lists: a table only, at 36px a row. Every header sorts. Each view shows the columns that mean
//    something in it, and a narrower table drops the least useful ones.
// 2. Media: master and detail. A title opens in a panel beside the page it was opened from (Lists,
//    Home or Search), which keeps its scroll and its sort; J and K walk through it, Escape closes. It
//    can take the whole width. Seasons fold, with only the Season in progress open.
// 3. Counters: in the status bar at the foot of the window, on every page, with the privacy policy.
//
// Navigation: a side bar from 900px, with search on top, the six views and their counts under Lists,
// and feedback and the account at its foot. It folds to a 52px strip of icons, and the views then sit
// over the table. Under 900px: the agreed bottom bar.
import './style.css';
import { type KeyboardEvent, useEffect, useMemo, useRef } from 'react';

import { store, useMediaItem, useNav } from '../../kit';
import { Home } from './Home';
import { Lists } from './Lists';
import { Media } from './Media';
import { type Base, listOf, type Place, PlaceContext, shortcuts } from './model';
import { Navigation, StatusBar } from './Navigation';
import { Search } from './Search';

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input:not([type=checkbox]), textarea, select');
const titles = (pane: HTMLElement | null) =>
  [...(pane?.querySelectorAll<HTMLElement>('[data-open]') ?? [])].filter((e) =>
    e.checkVisibility(),
  );

export default function Console() {
  const { page, q, go } = useNav();
  const item = useMediaItem();
  const openId = page === 'media' ? item.id : null;
  const main = useRef<HTMLElement>(null);
  const master = useRef<HTMLDivElement>(null);
  const detail = useRef<HTMLDivElement>(null);

  // A Media reached by its address opens beside the list that holds it. Kept while it stays open, so
  // changing its Status doesn't swap the list under the person.
  const direct = useMemo(() => {
    const entry = store.get().find((i) => i.id === openId)?.entry;
    return entry ? listOf(entry) : null;
  }, [openId]);

  const beforeSearch = useRef<[string, Record<string, string>]>(['home', {}]);
  useEffect(() => {
    if (page !== 'search' && q.from !== 'search') beforeSearch.current = [page, q];
  }, [page, q]);

  const place = useMemo<Place>(() => {
    const { id: _, from, wide, ...rest } = q;
    const base = (openId ? (from ?? (direct ? 'lists' : 'none')) : page) as Base;
    const baseQ = openId && !from && direct ? { ...rest, list: direct } : rest;
    return {
      base,
      q: baseQ,
      openId,
      open: (id) =>
        go('media', { ...baseQ, id, from: base === 'none' ? '' : base, wide: wide ?? '' }),
      close: () => go(base === 'none' ? 'home' : base, base === 'none' ? {} : baseQ),
      leaveSearch: () => go(...beforeSearch.current),
    };
  }, [q, page, openId, direct, go]);

  // The open title stays in sight in the page beside; a panel that covers that page takes the focus.
  useEffect(() => {
    const row = titles(master.current).find((e) => e.dataset.open === openId);
    row?.closest('[data-row]')?.scrollIntoView({ block: 'nearest' });
    detail.current?.scrollTo(0, 0);
    const covered = !row?.checkVisibility({ visibilityProperty: true });
    if (openId && covered && !detail.current?.contains(document.activeElement))
      detail.current?.focus({ preventScroll: true });
  }, [openId]);

  const closePanel = () => {
    const [id, inside] = [openId, detail.current?.contains(document.activeElement)];
    place.close();
    if (inside)
      requestAnimationFrame(() =>
        titles(master.current)
          .find((e) => e.dataset.open === id)
          ?.focus(),
      );
  };

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== '/' || typing(event.target) || !shortcuts.get()) return;
      event.preventDefault();
      const field = document.querySelector<HTMLInputElement>('.dir-console [data-search]');
      if (page !== 'search') go('search');
      field?.focus();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [page, go]);

  /** A row that leaves (marked, moved, removed) passes the focus to the one that takes its place. */
  const keepFocus = (target: EventTarget) => {
    if (!(target instanceof Element)) return;
    const row = target.closest('[data-row]')?.querySelector<HTMLElement>('[data-open]');
    const at = row ? titles(master.current).indexOf(row) : -1;
    if (at < 0) return;
    setTimeout(() => {
      if (document.activeElement !== document.body) return;
      const now = titles(master.current);
      now[Math.min(at, now.length - 1)]?.focus({ preventScroll: true });
    }, 60);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey || document.querySelector(':popover-open'))
      return;
    if (event.key === 'Escape' && openId) return closePanel();
    if (typing(event.target)) return;
    const letters = shortcuts.get();
    const active = document.activeElement as HTMLElement;
    if (letters && event.key === 'm') {
      const mark =
        active.closest('[data-row]')?.querySelector<HTMLElement>('[data-mark]') ??
        (detail.current?.contains(active)
          ? detail.current.querySelector<HTMLElement>('[data-primary-mark]')
          : null);
      mark?.click();
      return;
    }
    const onTitle = active.dataset.open !== undefined;
    const by =
      letters && event.key === 'j'
        ? 1
        : letters && event.key === 'k'
          ? -1
          : onTitle && event.key === 'ArrowDown'
            ? 1
            : onTitle && event.key === 'ArrowUp'
              ? -1
              : 0;
    if (!by) return;
    const all = titles(master.current);
    const inMaster = master.current?.contains(active);
    const row = active.closest('[data-row]')?.querySelector<HTMLElement>('[data-open]');
    const at = inMaster && row ? all.indexOf(row) : all.findIndex((e) => e.dataset.open === openId);
    const to = all[at < 0 ? 0 : at + by];
    if (!to) return;
    event.preventDefault();
    if (inMaster || !openId) to.focus();
    if (openId && to.dataset.open) place.open(to.dataset.open);
  };

  const Page = { home: Home, lists: Lists, search: Search, none: null }[place.base];
  return (
    <PlaceContext value={place}>
      <div className="app">
        <a
          className="skip"
          href="#content"
          onClick={(e) => {
            e.preventDefault();
            main.current?.focus();
          }}
        >
          Skip to content
        </a>
        <Navigation />
        {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: shortcuts for the controls inside */}
        <main
          ref={main}
          id="content"
          tabIndex={-1}
          onKeyDown={onKeyDown}
          onClickCapture={(e) => keepFocus(e.target)}
          onChangeCapture={(e) => keepFocus(e.target)}
          data-open={openId ? '' : undefined}
          data-wide={openId && (q.wide || !Page) ? '' : undefined}
        >
          {Page ? (
            <div
              ref={master}
              className="master"
              // A new page or view starts at its top; opening a Media beside it doesn't move it.
              key={`${place.base}-${place.q.list ?? ''}-${place.q.view ?? ''}`}
            >
              <Page />
            </div>
          ) : page === 'media' ? null : (
            <div className="master">
              <div className="bar">
                <h1>{page === 'friends' ? 'Friends' : 'Recommendations'}</h1>
              </div>
              <p className="lead">On the phone app for now, and coming to the web.</p>
            </div>
          )}
          {openId ? (
            <section ref={detail} className="detail" aria-label={item.title} tabIndex={-1}>
              <Media />
            </section>
          ) : null}
        </main>
        <StatusBar />
      </div>
    </PlaceContext>
  );
}
