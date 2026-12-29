// PROTOTYPE, throwaway: what Split's Home and Lists share. Which title is chosen, the keys that move
// the choice, the row's own button, and the pane that shows the chosen title.
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  dateIn,
  dateText,
  episodeAt,
  facts,
  type Item,
  nextUp,
  total,
  touchedText,
  useEntry,
  useItems,
  useNav,
  whenText,
} from '../../kit';
import {
  Icon,
  MarkButton,
  MoreMenu,
  Poster,
  ProgressDots,
  RatingEdit,
  StatusSelect,
} from '../orbit2/parts';

/** Two panes fit from here on. Below, a row opens the Media page. The same number is in style.css. */
const twoPanes = matchMedia('(min-width: 1000px)');
const useWide = () =>
  useSyncExternalStore(
    (changed) => {
      twoPanes.addEventListener('change', changed);
      return () => twoPanes.removeEventListener('change', changed);
    },
    () => twoPanes.matches,
  );

export interface Choice {
  wide: boolean;
  /** The Media in the pane. It stays there when a Mark takes its row away, so it can be rated. */
  chosen: string | undefined;
  choose: (id: string) => void;
  open: (id: string) => void;
  list: RefObject<HTMLDivElement | null>;
}

const rowsIn = (list: HTMLElement | null) => [
  ...(list?.querySelectorAll<HTMLElement>('[data-pick]') ?? []),
];
/** Gives a lost focus back to the row of `id`, or to the one now in place `at`. */
function focusLost(list: HTMLElement | null, id: string | undefined, at: number) {
  if (document.activeElement !== document.body) return;
  const rows = rowsIn(list);
  const row = rows.find((r) => r.dataset.pick === id) ?? rows[Math.min(at, rows.length - 1)];
  row?.focus({ preventScroll: true });
}
const isTyping = (target: Element) =>
  target.matches('input:not([type=checkbox]), textarea, select') || !!target.closest('.o-menu');

/**
 * `first` is chosen until the address names another (`q.pick`). `arrangement` changes when the rows
 * are put in another order by the person, and not when a Mark moves one.
 */
export function useChoice(first: string | undefined, arrangement = ''): Choice {
  const { q, set, go } = useNav();
  const wide = useWide();
  const list = useRef<HTMLDivElement>(null);
  const [arrival] = useState(first);
  const chosen = q.pick || arrival;
  const choose = (id: string) => set({ pick: id });
  const open = (id: string) => go('media', { id });

  // Where the choice was made. After a Mark moved or removed the row, J goes on from this place.
  const spot = useRef(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another order gives the row another place
  useEffect(() => {
    spot.current = Math.max(
      0,
      rowsIn(list.current).findIndex((row) => row.dataset.pick === chosen),
    );
  }, [chosen, arrangement]);

  useEffect(() => {
    if (!wide) return;
    const onKey = (event: KeyboardEvent) => {
      const { key, target } = event;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!(target instanceof Element) || isTyping(target)) return;
      const free = target === document.body || target.matches('[data-pick]');
      if (key === 'Enter' && target === document.body && chosen) return open(chosen);
      if (key.toLowerCase() === 'm' && !event.repeat) {
        document.querySelector<HTMLElement>('.ms-pane .o-btn--pop')?.click();
        // The marked row may have moved to another day or gone: the focus goes with it, or to the next.
        if (free) setTimeout(() => focusLost(list.current, chosen, spot.current), 60);
        return;
      }
      const down = key.toLowerCase() === 'j' || (free && key === 'ArrowDown');
      const up = key.toLowerCase() === 'k' || (free && key === 'ArrowUp');
      if (!down && !up) return;
      event.preventDefault();
      const others = rowsIn(list.current).filter((row) => row.dataset.pick !== chosen);
      const to = others[spot.current - (up ? 1 : 0)];
      if (!to?.dataset.pick) return;
      choose(to.dataset.pick);
      to.focus({ preventScroll: true });
      to.closest('[data-row]')?.scrollIntoView({ block: 'nearest' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // A row that leaves under the person's hand passes the focus to the one that takes its place.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const row = target?.closest('[data-row]')?.querySelector<HTMLElement>('[data-pick]');
      const at = row ? rowsIn(list.current).indexOf(row) : -1;
      if (at < 0) return;
      setTimeout(() => {
        focusLost(list.current, undefined, at);
      }, 60);
    };
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, []);

  return { wide, chosen, choose, open, list };
}

/**
 * A row's title: the button that covers the whole row. It chooses the title; Enter or a double click
 * opens its page. After the chosen one comes a way to the pane that shows when it has the focus.
 */
export function Pick({ item, line, choice }: { item: Item; line: ReactNode; choice: Choice }) {
  const { wide, chosen, choose, open } = choice;
  const isChosen = wide && chosen === item.id;
  return (
    <>
      <button
        type="button"
        data-pick={item.id}
        aria-pressed={wide ? isChosen : undefined}
        onClick={() => (wide ? choose(item.id) : open(item.id))}
        onDoubleClick={() => open(item.id)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          open(item.id);
        }}
        className="ms-pick"
      >
        <Poster item={item} small />
        <span className="o-row__text">
          <span className="o-row__title">{item.title}</span>
          <span className="o-row__sub">{line}</span>
        </span>
      </button>
      {isChosen ? (
        <button
          type="button"
          className="ms-skip"
          onClick={() => document.getElementById('ms-pane')?.focus({ preventScroll: true })}
        >
          To the details
        </button>
      ) : null}
    </>
  );
}

const fullDate = (days: number) =>
  dateIn(days).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    ...(Math.abs(days) > 300 ? { year: 'numeric' } : { weekday: 'long' }),
  });

/** What the entry waits on, or where it ended: a label, a time and a line. */
function waiting(item: Item) {
  const { entry } = item;
  if (!entry) return null;
  const changed = touchedText(entry.touched);
  if (entry.status === 'completed')
    return {
      label: 'Last change',
      when: changed,
      line: item.kind === 'Movie' ? 'Watched' : `All ${total(item)} episodes watched`,
    };
  const next = nextUp(item);
  if (!next) return null;
  const when = next.days < -14 ? dateText(next.days) : whenText(next.days);
  if (item.kind === 'Movie')
    return {
      label: 'Release',
      when: next.days < -14 ? 'Out' : when,
      line: fullDate(next.days),
    };
  const episode = episodeAt(item, entry.watched);
  return {
    label:
      entry.status === 'dropped'
        ? 'Stopped before'
        : entry.paused
          ? 'Paused before'
          : 'Next episode',
    when,
    line: episode ? `${episode.code} · ${episode.name}` : next.line,
  };
}

function Details({ item }: { item: Item }) {
  const { go } = useNav();
  const { togglePaused } = useEntry(item);
  const { entry } = item;
  const [kind, ...rest] = facts(item);
  const waits = waiting(item);
  return (
    <div className="ms-pane__in">
      <div className="ms-art o-night">
        {item.poster ? <img src={item.poster} alt="" className="ms-art__glow" /> : null}
        <div className="ms-art__poster">
          <Poster item={item} />
        </div>
        <div className="ms-art__text">
          <p className="o-accent ms-art__kind">{kind}</p>
          <h2 className={`ms-art__title ${item.title.length > 20 ? 'is-long' : ''}`}>
            {item.title}
          </h2>
          <p className="ms-art__facts">{rest.join(' · ')}</p>
          <p className="ms-art__facts">{item.genres.slice(0, 2).join(', ')}</p>
        </div>
      </div>
      <div className="ms-body">
        {entry && waits ? (
          <div className="ms-next">
            <p className="o-next__when">
              {waits.label}
              <span>{waits.when}</span>
            </p>
            <p className="ms-next__name">{waits.line}</p>
            {item.kind === 'Series' ? <ProgressDots item={item} /> : null}
            <MarkButton item={item} as="pop" />
          </div>
        ) : null}
        <div className={`ms-yours ${entry ? '' : 'is-new'}`}>
          <div className="ms-yours__status">
            <p aria-hidden="true">{entry ? 'Status' : 'Not on your lists'}</p>
            <StatusSelect item={item} wide add="Add to my lists" />
          </div>
          {entry ? <RatingEdit item={item} /> : null}
        </div>
        {entry?.paused ? (
          <p className="ms-paused">
            <Icon name="pause" /> Paused, so it stays off your Timeline.
            <button type="button" className="o-btn o-btn--small" onClick={togglePaused}>
              Resume
            </button>
          </p>
        ) : null}
        <p className="ms-overview">{item.overview || 'No synopsis.'}</p>
        <div className="ms-foot">
          <button type="button" className="o-btn" onClick={() => go('media', { id: item.id })}>
            Open the page
            <Icon name="right" />
          </button>
          <p className="ms-keys" aria-hidden="true">
            <kbd>J</kbd>
            <kbd>K</kbd> move
            <kbd>M</kbd> mark
            <kbd>↵</kbd> open
          </p>
          <MoreMenu item={item} />
        </div>
      </div>
    </div>
  );
}

/** The chosen title, beside the list. Only where two panes fit. */
export function Pane({ choice }: { choice: Choice }) {
  const item = useItems().find((i) => i.id === choice.chosen);
  if (!choice.wide) return null;
  return (
    <aside id="ms-pane" tabIndex={-1} aria-label="The chosen title" className="ms-pane">
      {item ? (
        <Details key={item.id} item={item} />
      ) : (
        <p className="o-quiet ms-pane__none">Choose a title and it shows here.</p>
      )}
    </aside>
  );
}
