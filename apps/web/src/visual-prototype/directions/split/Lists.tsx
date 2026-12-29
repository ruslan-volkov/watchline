// PROTOTYPE, throwaway: Split's Lists. One table, sorted from its column headings, each view with the
// columns that mean something in it, and the same pane as Home beside it.
import {
  counters,
  dateText,
  inList,
  type Item,
  type ListKey,
  listKeys,
  lists,
  nextUp,
  statuses,
  statusNames,
  total,
  touchedText,
  useItems,
  useNav,
  whenText,
} from '../../kit';
import {
  Count,
  Icon,
  MarkButton,
  MoreMenu,
  ProgressDots,
  RatingDots,
  StatusSelect,
} from '../orbit2/parts';
import { Pane, Pick, useChoice } from './pane';

type Column =
  | 'title'
  | 'next'
  | 'release'
  | 'progress'
  | 'kind'
  | 'year'
  | 'rating'
  | 'status'
  | 'touched';
type Direction = 'asc' | 'desc';
/** `first`: the direction a first click gives, the useful end first. */
const columns: Record<
  Column,
  { name: string; first: Direction; value: (i: Item) => string | number | null }
> = {
  title: { name: 'Title', first: 'asc', value: (i) => i.title },
  next: { name: 'Next', first: 'asc', value: (i) => nextUp(i)?.days ?? null },
  release: { name: 'Release', first: 'desc', value: (i) => i.outIn },
  progress: {
    name: 'Progress',
    first: 'desc',
    value: (i) => (total(i) ? (i.entry?.watched ?? 0) / total(i) : null),
  },
  kind: { name: 'Type', first: 'asc', value: (i) => i.kind },
  year: { name: 'Year', first: 'desc', value: (i) => i.year },
  rating: { name: 'Rating', first: 'desc', value: (i) => i.entry?.rating ?? null },
  status: {
    name: 'Status',
    first: 'asc',
    value: (i) => (i.entry ? statuses.indexOf(i.entry.status) : null),
  },
  touched: { name: 'Changed', first: 'desc', value: (i) => -(i.entry?.touched ?? 0) },
};
/** The second column is the one a phone keeps. */
const shown: Record<ListKey, Column[]> = {
  now: ['title', 'progress', 'next', 'touched'],
  plan: ['title', 'release', 'kind', 'touched'],
  completed: ['title', 'rating', 'kind', 'year', 'touched'],
  dropped: ['title', 'rating', 'progress', 'touched'],
  paused: ['title', 'progress', 'status', 'touched'],
  all: ['title', 'status', 'rating', 'touched'],
};
const emptyText: Record<ListKey, string> = {
  now: 'Nothing on the go. Mark an episode of a series and it moves here.',
  plan: 'Nothing planned. Search for a title and add it.',
  completed: 'Nothing completed yet. What you finish moves here.',
  dropped: 'Nothing dropped.',
  paused: 'Nothing paused. Pause a title to keep it off your Timeline.',
  all: 'Your lists are empty. Search for a title and add it.',
};

function arrange(rows: Item[], by: Column, dir: Direction) {
  const { value } = columns[by];
  return [...rows].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    // An empty cell is last in both directions.
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    const order = typeof x === 'string' ? x.localeCompare(String(y)) : x - Number(y);
    return (dir === 'asc' ? order : -order) || a.title.localeCompare(b.title);
  });
}

function Cell({ item, column }: { item: Item; column: Column }) {
  if (column === 'progress') return <ProgressDots item={item} />;
  if (column === 'rating') return <RatingDots item={item} />;
  if (column === 'status') return <StatusSelect item={item} wide quiet />;
  if (column === 'kind') return item.kind;
  if (column === 'year') return item.year;
  if (column === 'touched') return touchedText(item.entry?.touched ?? 0);
  const next = nextUp(item);
  if (!next) return 'Up to date';
  if (column === 'release' && next.days < -14) return 'Out';
  return next.days < -14 || next.days > 60 ? dateText(next.days) : whenText(next.days);
}

/** The line under the title says what no column of the view does. */
function sub(item: Item, list: ListKey) {
  const genres = item.genres.slice(0, 2).join(', ');
  if (list === 'now') return nextUp(item)?.line ?? 'Up to date';
  if (list === 'plan') return `${item.year}${genres ? ` · ${genres}` : ''}`;
  if (list === 'completed') return genres || item.kind;
  const what = `${item.kind} · ${item.year}${item.entry?.paused && list === 'all' ? ' · Paused' : ''}`;
  // A phone has no Status column.
  return list === 'all' && item.entry ? (
    <>
      <span className="ms-phone">{statusNames[item.entry.status]} · </span>
      {what}
    </>
  ) : (
    what
  );
}

function View({ list }: { list: ListKey }) {
  const items = useItems();
  const { q, set } = useNav();
  const cols = shown[list];
  const by = cols.find((c) => c === q.sort) ?? 'touched';
  const dir: Direction = q.dir === 'asc' || q.dir === 'desc' ? q.dir : columns[by].first;
  const other: Direction = dir === 'asc' ? 'desc' : 'asc';
  const rows = arrange(inList(items, list), by, dir);
  const choice = useChoice(rows[0]?.id, by + dir);
  const c = counters(items);
  return (
    <div className="ms-split">
      <div ref={choice.list} className="ms-list">
        <div className="ms-head">
          <div>
            <h1 className="o-h1">Lists</h1>
            <ul className="ms-counters" aria-label="Your library">
              <li>
                <b>{c.episodes}</b> episodes
              </li>
              <li>
                <b>{c.series}</b> series
              </li>
              <li>
                <b>{c.movies}</b> movies
              </li>
              {c.averageRating ? (
                <li>
                  <b>{c.averageRating.toFixed(1)}</b> average rating
                </li>
              ) : null}
            </ul>
          </div>
        </div>
        <nav aria-label="Lists" className="ms-tabs">
          {listKeys.map((key) => (
            <button
              key={key}
              type="button"
              aria-current={list === key ? 'page' : undefined}
              onClick={() => set({ list: key, sort: '', dir: '', pick: '' })}
              className="o-view"
            >
              {lists[key].name}
              <Count>{inList(items, key).length}</Count>
            </button>
          ))}
        </nav>
        {rows.length ? (
          <>
            <div className="ms-sort">
              <label className="o-sort">
                <span>Sort by</span>
                <span className="o-sort__pill">
                  <select value={by} onChange={(e) => set({ sort: e.target.value, dir: '' })}>
                    {cols.map((col) => (
                      <option key={col} value={col}>
                        {columns[col].name}
                      </option>
                    ))}
                  </select>
                  <Icon name="down" />
                </span>
              </label>
              <button
                type="button"
                className="o-round"
                aria-label={`${dir === 'asc' ? 'Ascending' : 'Descending'}. Reverse the order`}
                onClick={() => set({ sort: by, dir: other })}
              >
                <span className={`ms-arrow is-${dir}`} />
              </button>
            </div>
            <table className={`ms-table ms-table--${list}`}>
              <caption className="o-sr">{lists[list].name}</caption>
              <thead>
                <tr>
                  {cols.map((col) => (
                    <th
                      key={col}
                      scope="col"
                      className={`ms-c-${col}`}
                      aria-sort={
                        by === col ? (dir === 'asc' ? 'ascending' : 'descending') : undefined
                      }
                    >
                      <button
                        type="button"
                        onClick={() =>
                          set({ sort: col, dir: by === col ? other : columns[col].first })
                        }
                      >
                        {columns[col].name}
                        <span className={`ms-arrow is-${by === col ? dir : 'off'}`} />
                      </button>
                    </th>
                  ))}
                  <th scope="col" className="ms-c-acts">
                    <span className="o-sr">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const isChosen = choice.wide && choice.chosen === item.id;
                  return (
                    <tr key={item.id} data-row="" className={isChosen ? 'is-chosen o-night' : ''}>
                      {cols.map((col, n) => (
                        <td key={col} className={`ms-c-${col} ${n === 1 ? 'is-kept' : ''}`}>
                          {col === 'title' ? (
                            <Pick item={item} line={sub(item, list)} choice={choice} />
                          ) : (
                            <Cell item={item} column={col} />
                          )}
                        </td>
                      ))}
                      <td className="ms-c-acts">
                        <span className="ms-acts">
                          {list === 'now' ? <MarkButton item={item} as="round" /> : null}
                          <MoreMenu item={item} moves="always" />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </>
        ) : (
          <p className="o-quiet o-empty">{emptyText[list]}</p>
        )}
      </div>
      <Pane choice={choice} />
    </div>
  );
}

export function Lists() {
  const { q } = useNav();
  const list = listKeys.find((key) => key === q.list) ?? 'now';
  return <View key={list} list={list} />;
}
