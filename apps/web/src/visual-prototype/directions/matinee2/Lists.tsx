// PROTOTYPE, throwaway: Matinee II's Lists. Six views as chips with their count, posters first with
// a table behind the switch, and the Library's counters as a card of big numerals in the fade. In a
// view that holds one Status, the Status pill steps back to a small "more" button.
import type { ReactNode } from 'react';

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
    <dl className="mn-counters" aria-label="Your library">
      {cells.map(([name, n]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{n}</dd>
        </div>
      ))}
    </dl>
  );
}

const nextLine = (i: Item) => {
  const next = nextUp(i);
  if (!next) return 'Up to date';
  if (i.kind === 'Movie')
    return next.days > 0 ? `Out ${whenText(next.days).toLowerCase()}` : 'Movie';
  return next.line;
};
const nextWhen = (i: Item) => {
  const next = nextUp(i);
  if (!next) return null;
  return next.days > 0 ? whenText(next.days) : 'Out now';
};

/** What stands under a poster, by view: the one thing that view is about. */
function noteOf(list: ListKey, i: Item): ReactNode {
  if (list === 'now') {
    const when = nextWhen(i);
    return (
      <>
        <span className="mn-clip">{nextLine(i)}</span>
        {when ? (
          <span className={when === 'Out now' ? 'mn-tag mn-tag-out' : 'mn-tag'}>{when}</span>
        ) : null}
      </>
    );
  }
  if (list === 'completed' || list === 'dropped')
    return (
      <>
        <Rated item={i} /> · {i.year}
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

/** These four views hold one Status each: saying it again on every title would only be noise. */
const oneStatus = (list: ListKey) => list !== 'all' && list !== 'paused';

function Table({ list, rows }: { list: ListKey; rows: Item[] }) {
  const columns = columnsOf[list];
  const quiet = oneStatus(list);
  return (
    <div className="mn-panel mn-table-card">
      <table className="mn-table">
        <thead>
          <tr>
            <th scope="col">Title</th>
            {columns.map((c) => (
              <th key={c} scope="col" className="mn-wide">
                {columnNames[c]}
              </th>
            ))}
            {quiet ? null : (
              <th scope="col" className="mn-wide">
                Status
              </th>
            )}
            <th scope="col">
              <span className="mn-sr">{quiet ? 'Mark, and move or remove' : 'Mark'}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.id}>
              <td className="mn-table-title">
                <div className="mn-row mn-row-small">
                  <MediaLink item={i} label={i.title} className="mn-row-poster">
                    <Poster item={i} />
                  </MediaLink>
                  <div className="mn-row-text">
                    <MediaLink item={i} className="mn-row-title" />
                    <p>
                      {list === 'now' ? <span className="mn-narrow">{nextLine(i)}</span> : null}
                      <span className={list === 'now' ? 'mn-wide' : ''}>
                        {i.kind}
                        {i.entry?.paused && list === 'all' ? ' · Paused' : ''}
                      </span>
                    </p>
                    {quiet ? null : (
                      <div className="mn-narrow">
                        <StatusMenu item={i} />
                      </div>
                    )}
                  </div>
                </div>
              </td>
              {columns.map((c) => (
                <td key={c} className="mn-wide">
                  {c === 'next' ? nextLine(i) : null}
                  {c === 'progress' ? (
                    total(i) ? (
                      <Progress item={i} />
                    ) : (
                      <span className="mn-none">–</span>
                    )
                  ) : null}
                  {c === 'year' ? i.year : null}
                  {c === 'rating' ? <Rated item={i} /> : null}
                  {c === 'touched' ? touchedText(i.entry?.touched ?? 0) : null}
                </td>
              ))}
              {quiet ? null : (
                <td className="mn-wide">
                  <StatusMenu item={i} />
                </td>
              )}
              <td className="mn-table-mark">
                <div>
                  <MarkButton item={i} look="round" className="mn-round-soft" />
                  {quiet ? <StatusMenu item={i} quiet /> : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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
      <div className="mn-head mn-head-lists">
        <h1 className="mn-display">Your lists</h1>
        <Counters />
      </div>
      <nav aria-label="Lists" className="mn-chips">
        {listKeys.map((key) => (
          <button
            key={key}
            type="button"
            aria-current={list === key ? 'page' : undefined}
            onClick={() => set({ list: key })}
            className="mn-chip"
          >
            {lists[key].name}
            <span>{inList(items, key).length}</span>
          </button>
        ))}
      </nav>
      <div className="mn-tools">
        <h2 className="mn-h2">
          {lists[list].name} <span className="mn-count">{rows.length}</span>
        </h2>
        <label className="mn-select">
          <span>Sort by</span>
          <select aria-label="Sort by" value={sort} onChange={(e) => set({ sort: e.target.value })}>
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
        <p className="mn-empty mn-panel">
          Nothing here yet. Titles land here as their Status changes.
        </p>
      ) : as === 'posters' ? (
        <ul className="mn-grid">
          {rows.map((i) => (
            <PosterCard key={i.id} item={i} note={noteOf(list, i)} quiet={oneStatus(list)} />
          ))}
        </ul>
      ) : (
        <Table list={list} rows={rows} />
      )}
    </>
  );
}
