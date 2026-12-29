// PROTOTYPE, throwaway: Week's Lists. The six views are Home's strip again: a dot each, sized by how
// many titles it holds. Posters first, a table behind the switch, the counters as one line of figures.
import type { CSSProperties, ReactNode } from 'react';

import {
  counters,
  inList,
  type Item,
  type ListKey,
  listKeys,
  lists,
  nextUp,
  type Sort,
  sorted,
  sorts,
  total,
  touchedText,
  useItems,
  useNav,
  whenText,
} from '../../kit';
import {
  hue,
  Icon,
  MarkButton,
  MediaLink,
  Poster,
  PosterCard,
  Progress,
  Rated,
  StatusMenu,
  Switch,
} from './parts';

function Counters() {
  const c = counters(useItems());
  const cells: [string, string | number][] = [
    ['Movies', c.movies],
    ['Series', c.series],
    ['Episodes', c.episodes],
    ['Average rating', c.averageRating ? c.averageRating.toFixed(1) : '–'],
  ];
  return (
    <dl className="wk-counters">
      {cells.map(([name, n], i) => (
        <div key={name} className="wk-hue" style={hue(i / 3)}>
          <dt>{name}</dt>
          <dd>{n}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Area, not width, says how many: 38px for a handful, 76px for the fullest view. */
const dotSize = (n: number, most: number) =>
  n ? Math.max(38, Math.round(76 * Math.sqrt(n / Math.max(most, 1)))) : 30;

function Views({ items, list }: { items: Item[]; list: ListKey }) {
  const { set } = useNav();
  const most = inList(items, 'all').length;
  return (
    <nav aria-label="Lists" className="wk-views">
      {listKeys.map((key, i) => {
        const n = inList(items, key).length;
        return (
          <button
            key={key}
            type="button"
            aria-current={list === key ? 'page' : undefined}
            aria-label={`${lists[key].name}, ${n}`}
            onClick={() => set({ list: key })}
            className="wk-view wk-hue"
            style={{ ...hue(i / 5), '--size': `${dotSize(n, most)}px` } as CSSProperties}
          >
            <span className="wk-view-place">
              <span className={`wk-view-dot ${n ? '' : 'wk-view-dot-empty'}`}>{n}</span>
            </span>
            <span className="wk-view-name">{lists[key].name}</span>
          </button>
        );
      })}
    </nav>
  );
}

const nextLine = (i: Item) => {
  const next = nextUp(i);
  if (!next) return 'Up to date';
  return i.kind === 'Movie' ? 'Movie' : next.line;
};
function When({ item }: { item: Item }) {
  const next = nextUp(item);
  if (!next) return null;
  const out = next.days <= 0;
  return (
    <span className={`wk-tag ${out ? 'wk-tag-out' : ''}`}>
      {out ? 'Out now' : whenText(next.days)}
    </span>
  );
}

/** What stands under a poster, by view: the one thing that view is about. */
function noteOf(list: ListKey, i: Item): ReactNode {
  if (list === 'now')
    return (
      <>
        <span className="wk-clip">{nextLine(i)}</span>
        <When item={i} />
      </>
    );
  if (list === 'completed' || list === 'dropped')
    return (
      <>
        <Rated item={i} />
        <span>{i.year}</span>
      </>
    );
  return `${i.kind} · ${i.year}${i.entry?.paused && list === 'all' ? ' · Paused' : ''}`;
}

type Column = 'next' | 'progress' | 'year' | 'rating' | 'touched';
/** Each view shows only the columns that mean something in it. */
const columnsOf: Record<ListKey, Column[]> = {
  now: ['next', 'progress'],
  plan: ['year', 'touched'],
  completed: ['year', 'rating', 'touched'],
  dropped: ['progress', 'rating', 'touched'],
  paused: ['progress', 'touched'],
  all: ['year', 'progress', 'rating', 'touched'],
};
const columnNames: Record<Column, string> = {
  next: 'Next episode',
  progress: 'Progress',
  year: 'Year',
  rating: 'Rating',
  touched: 'Last change',
};
const cellOf: Record<Column, (i: Item) => ReactNode> = {
  next: (i) => (
    <>
      {nextLine(i)} <When item={i} />
    </>
  ),
  progress: (i) => (total(i) ? <Progress item={i} /> : <span className="wk-none">–</span>),
  year: (i) => i.year,
  rating: (i) => <Rated item={i} />,
  touched: (i) => touchedText(i.entry?.touched ?? 0),
};

function Table({ list, rows }: { list: ListKey; rows: Item[] }) {
  const columns = columnsOf[list];
  return (
    <table className="wk-table">
      <thead>
        <tr>
          <th scope="col">Title</th>
          {columns.map((c) => (
            <th key={c} scope="col" className="wk-wide">
              {columnNames[c]}
            </th>
          ))}
          <th scope="col" className="wk-wide">
            Status
          </th>
          <th scope="col">
            <span className="wk-sr">Mark</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((i) => (
          <tr key={i.id}>
            <td className="wk-table-title">
              <div className="wk-row">
                <MediaLink item={i} label={i.title} className="wk-row-poster">
                  <Poster item={i} />
                </MediaLink>
                <div className="wk-row-text">
                  <MediaLink item={i} className="wk-row-title" />
                  <p>
                    {list === 'now' ? <span className="wk-narrow">{nextLine(i)} · </span> : null}
                    {i.kind}
                    {i.entry?.paused && list === 'all' ? ' · Paused' : ''}
                  </p>
                  <div className="wk-narrow">
                    <StatusMenu item={i} />
                  </div>
                </div>
              </div>
            </td>
            {columns.map((c) => (
              <td key={c} className="wk-wide">
                {cellOf[c](i)}
              </td>
            ))}
            <td className="wk-wide">
              <StatusMenu item={i} />
            </td>
            <td className="wk-table-mark">
              <MarkButton item={i} look="round" />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Lists() {
  const items = useItems();
  const { q, set } = useNav();
  const list = listKeys.find((key) => key === q.list) ?? 'now';
  const sort = (Object.keys(sorts) as Sort[]).find((key) => key === q.sort) ?? 'touched';
  const as = q.as === 'table' ? 'table' : 'posters';
  const rows = sorted(inList(items, list), sort);
  return (
    <>
      <div className="wk-head wk-head-lists">
        <h1 className="wk-display">Your lists</h1>
        <Counters />
      </div>
      <Views items={items} list={list} />
      <section
        className="wk-sheet wk-hue"
        style={hue(listKeys.indexOf(list) / 5)}
        aria-labelledby="wk-list"
      >
        <div className="wk-tools">
          <h2 id="wk-list" className="wk-display">
            {lists[list].name}
          </h2>
          <label className="wk-select">
            <span>Sort by</span>
            <select
              aria-label="Sort by"
              value={sort}
              onChange={(e) => set({ sort: e.target.value })}
            >
              {(Object.keys(sorts) as Sort[]).map((key) => (
                <option key={key} value={key}>
                  {sorts[key]}
                </option>
              ))}
            </select>
            <Icon name="down" />
          </label>
          <Switch
            label="Show as"
            options={{ posters: ['Posters', 'posters'], table: ['Table', 'table'] }}
            value={as}
            pick={(v) => set({ as: v })}
          />
        </div>
        {rows.length === 0 ? (
          <p className="wk-note">Nothing here yet. Titles land here as their Status changes.</p>
        ) : as === 'posters' ? (
          <ul className="wk-grid wk-grid-5">
            {rows.map((i) => (
              <PosterCard key={i.id} item={i} note={noteOf(list, i)} />
            ))}
          </ul>
        ) : (
          <Table list={list} rows={rows} />
        )}
      </section>
    </>
  );
}
