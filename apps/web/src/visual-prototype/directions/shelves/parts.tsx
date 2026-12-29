// PROTOTYPE, throwaway: what Shelves adds to Orbit II's parts. A shelf that scrolls inside itself, the
// Status control and the menu for a card that lives on one, and focus that survives a card leaving.
import { type ReactNode, type RefObject, useCallback, useEffect, useRef, useState } from 'react';

import {
  canComplete,
  type Item,
  type Status,
  statuses,
  statusNames,
  useEntry,
  useMenu,
} from '../../kit';
import { Heading, Icon } from '../orbit2/parts';

const cardsIn = (within: Element | null | undefined) => [
  ...(within?.querySelectorAll<HTMLElement>('.ks-card') ?? []),
];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * How many of the shelf's cards are out of view on each side. `total` counts the ones it doesn't draw.
 */
function useShelf(total: number) {
  const row = useRef<HTMLDivElement>(null);
  const [out, setOut] = useState({ before: 0, after: 0, scrolls: false });
  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    const view = el.getBoundingClientRect();
    const middles = cardsIn(el).map((card) => {
      const box = card.getBoundingClientRect();
      return box.left + box.width / 2;
    });
    const before = middles.filter((x) => x < view.left).length;
    const reached = middles.filter((x) => x <= view.right).length;
    const next = {
      before,
      after: total - reached,
      scrolls: el.scrollWidth > el.clientWidth + 1,
    };
    setOut((was) =>
      was.before === next.before && was.after === next.after && was.scrolls === next.scrolls
        ? was
        : next,
    );
  }, [total]);
  // After every render, because a Mark changes the shelf; and on every resize.
  useEffect(measure);
  useEffect(() => {
    const seen = new ResizeObserver(measure);
    const el = row.current;
    if (el) seen.observe(el);
    // The browser scrolls the shelf with the arrow keys; the prototype's switcher must not hear them.
    const keep = (e: KeyboardEvent) => {
      if (el && el.scrollWidth > el.clientWidth + 1 && /^Arrow(Left|Right)$/.test(e.key))
        e.stopPropagation();
    };
    el?.addEventListener('keydown', keep);
    // The browser leaves a half-visible card where it is when the keyboard reaches it. The card goes to
    // the start of the shelf, where the row snaps.
    const reveal = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      const card = target.closest('.ks-card, .ks-rest');
      if (!el || !card || !target.matches(':focus-visible')) return;
      const [box, view] = [card.getBoundingClientRect(), el.getBoundingClientRect()];
      if (box.left < view.left || box.right > view.right)
        card.scrollIntoView({ inline: 'start', block: 'nearest' });
    };
    el?.addEventListener('focusin', reveal);
    return () => {
      seen.disconnect();
      el?.removeEventListener('keydown', keep);
      el?.removeEventListener('focusin', reveal);
    };
  }, [measure]);
  const step = (way: 1 | -1) => {
    const el = row.current;
    if (!el) return;
    el.scrollBy({
      left: way * Math.max(160, el.clientWidth * 0.8),
      behavior: calm() ? 'auto' : 'smooth',
    });
  };
  return { row, out, measure, step };
}

/**
 * A row of posters with its heading. It is as wide as its posters, so short shelves share a line; one
 * that doesn't fit scrolls inside itself and says how many titles are still out of view.
 */
export function Shelf({
  heading,
  name,
  total,
  aside,
  className = '',
  children,
}: {
  heading: ReactNode;
  name: string;
  total: number;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const { row, out, measure, step } = useShelf(total);
  const arrow = (way: 1 | -1, end: boolean) => (
    <button
      type="button"
      aria-label={`${way > 0 ? 'Next' : 'Previous'} titles in ${name}`}
      aria-disabled={end}
      onClick={() => (end ? undefined : step(way))}
      className="o-round ks-arrow"
    >
      <Icon name={way > 0 ? 'right' : 'left'} />
    </button>
  );
  return (
    <section data-shelf={name} aria-label={name} className={`ks-shelf ${className}`}>
      <div className="ks-shelf__head">
        {heading}
        <div className="ks-shelf__tools">
          {out.scrolls && out.after > 0 ? (
            <span className="ks-shelf__more">{out.after} more</span>
          ) : null}
          {out.scrolls ? (
            <>
              {arrow(-1, out.before === 0)}
              {arrow(1, out.after === 0)}
            </>
          ) : null}
          {aside}
        </div>
      </div>
      <div ref={row} onScroll={measure} className="ks-row">
        {children}
      </div>
    </section>
  );
}

export function ShelfHeading({
  name,
  count,
  tone,
}: {
  name: string;
  count: number;
  tone?: 'fade' | 'mid' | 'raspberry';
}) {
  return (
    <Heading count={count} tone={tone}>
      {name}
    </Heading>
  );
}

/** The Status control where there is only a poster to put it on: its Status's dot, on a solid pill. */
export function StatusDot({ item }: { item: Item }) {
  const { setStatus } = useEntry(item);
  const status = item.entry?.status;
  if (!status) return null;
  const early = !canComplete(item);
  return (
    <span className="ks-status" title={`Status: ${statusNames[status]}`}>
      <i className={`o-key o-key--${status}`} />
      <Icon name="down" />
      <select
        aria-label={`Status of ${item.title}`}
        value={status}
        onChange={(e) => setStatus(e.target.value as Status)}
      >
        {statuses.map((s) => (
          <option key={s} value={s} disabled={s === 'completed' && early}>
            {statusNames[s]}
            {s === 'completed' && early ? ' (not all out yet)' : ''}
          </option>
        ))}
      </select>
    </span>
  );
}

const panel = { width: 236, height: 108 };
/** H's menu, placed on the window: a shelf clips whatever hangs out of it. */
export function CardMenu({ item }: { item: Item }) {
  const { open, menu, panelId, toggle, close } = useMenu();
  const { remove, togglePaused } = useEntry(item);
  const [place, setPlace] = useState({ left: 0, top: 0 });
  const { entry } = item;
  useEffect(() => {
    if (!open) return;
    window.addEventListener('scroll', close, { capture: true, once: true });
    return () => window.removeEventListener('scroll', close, { capture: true });
  });
  if (!entry) return null;
  const run = (act: () => void) => () => {
    close();
    act();
  };
  const show = () => {
    const box = menu.current?.getBoundingClientRect();
    if (box) {
      const below = box.bottom + 6;
      setPlace({
        left: Math.max(8, box.right - panel.width),
        top: below + panel.height > window.innerHeight ? box.top - panel.height - 6 : below,
      });
    }
    toggle();
  };
  return (
    <div ref={menu} className="o-menu ks-menu">
      <button
        type="button"
        aria-label={`More for ${item.title}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={show}
        className="o-round o-round--quiet"
      >
        <Icon name="more" />
      </button>
      {open ? (
        <div id={panelId} className="o-menu__panel ks-menu__panel" style={place}>
          {entry.status === 'watching' || entry.status === 'plan_to_watch' ? (
            <button type="button" onClick={run(togglePaused)}>
              <Icon name={entry.paused ? 'play' : 'pause'} />
              {entry.paused ? 'Resume' : 'Pause'}
            </button>
          ) : null}
          <button type="button" onClick={run(remove)}>
            <Icon name="remove" className="o-icon--remove" />
            Remove from my lists
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * A Mark, a Status or a Remove can take its card off the shelf, and the focus with it. The focus then
 * goes to the card that took its place, or to the page's heading when the shelf is gone.
 */
export function useKeepFocus(): RefObject<HTMLDivElement | null> {
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = page.current;
    if (!root) return;
    const remember = (e: Event) => {
      const card = (e.target as Element).closest('.ks-card');
      const shelf = card?.closest('[data-shelf]');
      if (!card || !shelf) return;
      const at = cardsIn(shelf).indexOf(card as HTMLElement);
      setTimeout(() => {
        if (!root.isConnected || document.activeElement !== document.body) return;
        const left = shelf.isConnected ? cardsIn(shelf) : [];
        const next = left[at] ?? left.at(-1);
        const target =
          next?.querySelector<HTMLElement>('.o-round--mark, .o-btn--pop') ??
          next?.querySelector<HTMLElement>('select, button') ??
          root.querySelector<HTMLElement>('h1');
        target?.focus();
      }, 60);
    };
    root.addEventListener('click', remember, true);
    root.addEventListener('change', remember, true);
    return () => {
      root.removeEventListener('click', remember, true);
      root.removeEventListener('change', remember, true);
    };
  }, []);
  return page;
}
