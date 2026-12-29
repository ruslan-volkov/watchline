// PROTOTYPE, throwaway: Board's Lists. Every Status at once, as lanes side by side: Now watching, Plan
// to watch, Completed, and a last lane that holds Paused over Dropped. A card's Status control moves
// it to another lane (dragging it does the same, and is never needed). A lane folds after six cards;
// the list the address names (`q.list`) is the one unfolded, and "Everything" unfolds them all.
// "Table" (`q.as=table`) opens that list as Orbit II's sortable rows. Under 1080px the six lists
// become a picker over one lane at a time.
import { type DragEvent, useRef, useState } from 'react';

import {
  canComplete,
  counters,
  dateText,
  type Entry,
  inList,
  type Item,
  type ListKey,
  listKeys,
  lists,
  nextUp,
  type Sort,
  type Status,
  sorted,
  sorts,
  touchedText,
  useEntry,
  useItems,
  useNav,
} from '../../kit';
import {
  Count,
  fade,
  Icon,
  MarkButton,
  MediaLink,
  MoreMenu,
  Poster,
  ProgressDots,
  RatingDots,
  StatusSelect,
  Switch,
  vars,
} from '../orbit2/parts';

/** The board's stacks. An entry sits in exactly one. */
type Stack = Exclude<ListKey, 'all'>;
const lanes: Stack[][] = [['now'], ['plan'], ['completed'], ['paused', 'dropped']];
const stackOf = (e: Entry): Stack =>
  e.status === 'dropped'
    ? 'dropped'
    : e.status === 'completed'
      ? 'completed'
      : e.paused
        ? 'paused'
        : e.status === 'watching'
          ? 'now'
          : 'plan';
const statusOf: Record<Exclude<Stack, 'paused'>, Status> = {
  now: 'watching',
  plan: 'plan_to_watch',
  completed: 'completed',
  dropped: 'dropped',
};
const keyOf: Record<ListKey, string> = { ...statusOf, paused: 'paused', all: 'all' };
const none: Record<Stack, string> = {
  now: 'Nothing on the go.',
  plan: 'Nothing planned.',
  completed: 'Nothing finished yet.',
  paused: 'Nothing paused.',
  dropped: 'Nothing dropped.',
};
/** "today", "3 days ago", then the date itself. */
const added = (days: number) => (days < 14 ? touchedText(days).toLowerCase() : dateText(-days));
/** The cards a folded lane shows. */
const mostCards = 6;

/** The Library's counters, as one line above the board. */
function Counters({ items }: { items: Item[] }) {
  const c = counters(items);
  const stats: [string | number, string][] = [
    [c.episodes, 'Episodes'],
    [c.series, 'Series'],
    [c.movies, 'Movies'],
    [c.averageRating ? c.averageRating.toFixed(1) : '–', 'Average rating'],
  ];
  return (
    <dl className="lb-counts" aria-label="Your library">
      {stats.map(([value, name], n) => (
        <div key={name} className="lb-counts__one" style={vars({ '--c': fade(n / 3) })}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** What a drag is carrying, and where it was let go. */
type Drag = { id: string; from: Stack };

function Card({
  item,
  stack,
  dragged,
  onDrag,
  dropped,
}: {
  item: Item;
  stack: Stack;
  dragged: boolean;
  onDrag: (drag: Drag | null) => void;
  /** Read when the drag ends: the stack the card was let go on, if any. */
  dropped: () => Stack | null;
}) {
  const { setStatus, togglePaused } = useEntry(item);
  const { toast } = useNav();
  const next = nextUp(item);
  const waiting = stack === 'now' || stack === 'paused';
  const move = (to: Stack) => {
    const { entry } = item;
    if (!entry || to === stack) return;
    if (to === 'completed' && !canComplete(item))
      return toast(`${item.title} is not all out yet, so it can't be Completed`);
    if (to === 'paused')
      return entry.status === 'watching' || entry.status === 'plan_to_watch'
        ? togglePaused()
        : toast('Only what you are watching or planning can be paused');
    if (entry.paused) togglePaused();
    if (entry.status !== statusOf[to]) setStatus(statusOf[to]);
  };
  return (
    <li
      className={`lb-card lb-card--entry ${dragged ? 'is-dragged' : ''}`}
      draggable
      onDragStart={(e: DragEvent) => {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', item.title);
        onDrag({ id: item.id, from: stack });
      }}
      onDragEnd={() => {
        const to = dropped();
        onDrag(null);
        if (to) move(to);
      }}
    >
      <MediaLink item={item} className="lb-card__main">
        <Poster item={item} small />
        <span className="lb-card__text">
          <span className="lb-card__title">{item.title}</span>
          <span className="lb-card__sub">
            {waiting ? (next?.line ?? 'Up to date') : `${item.kind} · ${item.year}`}
          </span>
          {stack === 'completed' ? (
            <RatingDots item={item} />
          ) : stack === 'plan' ? (
            <span className="lb-card__sub">
              {next && next.days > 0
                ? `Out ${dateText(next.days)}`
                : `Added ${added(item.entry?.touched ?? 0)}`}
            </span>
          ) : (
            <ProgressDots item={item} />
          )}
        </span>
      </MediaLink>
      {stack === 'now' ? <MarkButton item={item} as="round" /> : null}
      <div className="lb-card__foot">
        <StatusSelect item={item} wide quiet />
        <MoreMenu item={item} />
      </div>
    </li>
  );
}

function Lane({
  stack,
  rows,
  open,
  focused,
  drag,
  onDrag,
  dropped,
  onDrop,
}: {
  stack: Stack;
  rows: Item[];
  /** Unfolded: every card shows. */
  open: boolean;
  /** The list the address names. */
  focused: boolean;
  drag: Drag | null;
  onDrag: (drag: Drag | null) => void;
  dropped: () => Stack | null;
  onDrop: (stack: Stack) => void;
}) {
  const { set } = useNav();
  const [over, setOver] = useState(false);
  const takes = drag !== null && drag.from !== stack;
  const shown = open ? rows : rows.slice(0, mostCards);
  return (
    // Dragging is an extra: the Status control on each card does the same.
    <section
      className={`lb-col lb-stack lb-stack--${stack} ${open ? 'is-open' : ''} ${takes ? 'is-target' : ''} ${takes && over ? 'is-over' : ''}`}
      aria-labelledby={`lb-${stack}`}
      onDragOver={(e) => {
        if (!takes) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (takes) onDrop(stack);
      }}
    >
      <header className="lb-col__head">
        <h2 id={`lb-${stack}`} className="lb-col__name">
          <i aria-hidden="true" className={`o-key o-key--${keyOf[stack]}`} />
          {lists[stack].name}
          <span className="lb-col__count">{rows.length}</span>
        </h2>
      </header>
      {rows.length ? (
        <ul className="lb-cards lb-cards--apart">
          {shown.map((item) => (
            <Card
              key={item.id}
              item={item}
              stack={stack}
              dragged={drag?.id === item.id}
              onDrag={onDrag}
              dropped={dropped}
            />
          ))}
        </ul>
      ) : (
        <p className="lb-none">{none[stack]}</p>
      )}
      {rows.length > mostCards && (!open || (focused && stack !== 'now')) ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => set({ list: open ? '' : stack })}
          className="o-btn o-btn--small lb-more lb-more--fold"
        >
          {open ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      ) : null}
    </section>
  );
}

function Board({ items, list, sort }: { items: Item[]; list: ListKey; sort: Sort }) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const target = useRef<Stack | null>(null);
  const kept = items.filter((i) => i.entry);
  const dropped = () => {
    const to = target.current;
    target.current = null;
    return to;
  };
  return (
    <div className="lb-board lb-board--lists">
      {lanes.map((stacks) => (
        <div key={stacks.join()} className="lb-lane">
          {stacks.map((stack) => (
            <Lane
              key={stack}
              stack={stack}
              rows={sorted(
                kept.filter((i) => i.entry && stackOf(i.entry) === stack),
                sort,
              )}
              open={list === 'all' || list === stack}
              focused={list === stack}
              drag={drag}
              onDrag={setDrag}
              dropped={dropped}
              onDrop={(to) => {
                target.current = to;
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

type Column = 'next' | 'progress' | 'year' | 'rating' | 'touched';
/** The table is Orbit II's: each list shows only the columns that mean something in it. */
const columnsOf: Record<ListKey, Column[]> = {
  now: ['next', 'progress'],
  plan: ['year', 'touched'],
  completed: ['year', 'rating', 'touched'],
  dropped: ['progress', 'rating', 'touched'],
  paused: ['progress', 'touched'],
  all: ['year', 'progress', 'rating', 'touched'],
};
const columns: Record<Column, { name: string; width: string }> = {
  next: { name: 'Next episode', width: 'minmax(0, 1fr)' },
  progress: { name: 'Progress', width: 'minmax(0, 1.150fr)' },
  year: { name: 'Year', width: '52px' },
  rating: { name: 'Rating', width: '108px' },
  touched: { name: 'Last change', width: '100px' },
};
const mixed: ListKey[] = ['paused', 'all'];

function Cell({ item, column }: { item: Item; column: Column }) {
  if (column === 'next')
    return <span className="o-cell o-cell--text">{nextUp(item)?.line ?? 'Up to date'}</span>;
  if (column === 'progress')
    return (
      <span className="o-cell">
        <ProgressDots item={item} />
      </span>
    );
  if (column === 'rating')
    return (
      <span className="o-cell">
        <RatingDots item={item} />
      </span>
    );
  return (
    <span className="o-cell o-cell--text o-cell--quiet">
      {column === 'year' ? item.year : touchedText(item.entry?.touched ?? 0)}
    </span>
  );
}

function Table({ rows, list }: { rows: Item[]; list: ListKey }) {
  const shown = columnsOf[list];
  const template = vars({
    '--cols': `minmax(0, 1.350fr) ${shown.map((c) => columns[c].width).join(' ')} 156px ${list === 'now' ? '92px' : '44px'}`,
  });
  return (
    <section className="o-table lb-table" style={template} aria-labelledby="lb-table">
      <h2 id="lb-table" className="o-sr">
        {lists[list].name}
      </h2>
      <div className="o-table__head" aria-hidden="true">
        <span>Title</span>
        {shown.map((c) => (
          <span key={c}>{columns[c].name}</span>
        ))}
        <span>Status</span>
        <span />
      </div>
      <ul>
        {rows.map((i) => (
          <li key={i.id} className="o-row o-row--entry">
            <MediaLink item={i} className="o-row__main">
              <Poster item={i} small />
              <span className="o-row__text">
                <span className="o-row__title">{i.title}</span>
                <span className="o-row__sub">
                  {list === 'now' ? (
                    <span className="o-narrow">{nextUp(i)?.line ?? 'Up to date'}</span>
                  ) : null}
                  <span className={list === 'now' ? 'o-wide' : ''}>
                    {i.kind}
                    {i.entry?.paused && list !== 'paused' ? ' · Paused' : ''}
                  </span>
                </span>
              </span>
            </MediaLink>
            {shown.map((c) => (
              <Cell key={c} item={i} column={c} />
            ))}
            <span className="o-cell o-cell--status">
              <StatusSelect item={i} wide quiet={!mixed.includes(list)} />
            </span>
            <span className="o-row__acts">
              {list === 'now' ? <MarkButton item={i} as="round" /> : null}
              <MoreMenu item={i} moves="narrow" />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Lists() {
  const items = useItems();
  const { q, set } = useNav();
  const list = listKeys.find((key) => key === q.list) ?? 'now';
  const sort = (Object.keys(sorts) as Sort[]).find((key) => key === q.sort) ?? 'touched';
  const as = q.as === 'table' ? 'table' : 'board';
  const rows = sorted(inList(items, list), sort);
  return (
    <>
      <div className="o-pagehead lb-head">
        <div>
          <p className="o-accent">Everything you keep</p>
          <h1 className="o-h1">
            Lists <Count>{inList(items, 'all').length}</Count>
          </h1>
        </div>
        <div className="lb-tools">
          <label className="o-sort">
            <span>Sort by</span>
            <span className="o-sort__pill">
              <select value={sort} onChange={(e) => set({ sort: e.target.value })}>
                {(Object.keys(sorts) as Sort[]).map((key) => (
                  <option key={key} value={key}>
                    {sorts[key]}
                  </option>
                ))}
              </select>
              <Icon name="down" />
            </span>
          </label>
          <Switch
            label="Show as"
            options={{
              board: { name: 'Board', icon: 'posters' },
              table: { name: 'Table', icon: 'rows' },
            }}
            value={as}
            pick={(v) => set({ as: v === 'table' ? 'table' : '' })}
          />
        </div>
      </div>
      <div className={`lb-bar lb-bar--${as}`}>
        <Counters items={items} />
        {as === 'board' ? (
          <button
            type="button"
            aria-pressed={list === 'all'}
            onClick={() => set({ list: list === 'all' ? '' : 'all' })}
            className="o-btn o-btn--small lb-unfold"
          >
            Unfold all
          </button>
        ) : null}
        <nav aria-label="Lists" className="o-views lb-views">
          {listKeys.map((key) => (
            <button
              key={key}
              type="button"
              aria-current={list === key ? 'page' : undefined}
              onClick={() => set({ list: key })}
              className="o-view"
            >
              <i className={`o-key o-key--${keyOf[key]}`} />
              {lists[key].name}
              <Count>{inList(items, key).length}</Count>
            </button>
          ))}
        </nav>
      </div>
      {as === 'board' ? (
        <Board items={items} list={list} sort={sort} />
      ) : rows.length ? (
        <Table rows={rows} list={list} />
      ) : (
        <p className="o-quiet o-empty">Nothing here.</p>
      )}
    </>
  );
}
