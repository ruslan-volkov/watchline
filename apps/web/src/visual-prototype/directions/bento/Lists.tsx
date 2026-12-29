// PROTOTYPE, throwaway: Bento's Lists. A rail on the left holds the page's name, the six views with
// their counts, the sort and the posters/rows switch, and at its foot the Library's counters, small.
// Beside it the entries are a wall of posters; rows are behind the switch (`as=table`). Under 900px
// the rail lies down: the views become a row of pills above the entries.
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
  touchedText,
  useItems,
  useNav,
} from '../../kit';
import {
  Count,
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

type Column = 'progress' | 'year' | 'rating' | 'touched';
/** Beside the rail a row has room for two columns: each view shows the two that mean most in it. */
const columnsOf: Record<ListKey, Column[]> = {
  now: ['progress'],
  plan: ['year', 'touched'],
  completed: ['rating', 'touched'],
  dropped: ['progress', 'rating'],
  paused: ['progress', 'touched'],
  all: ['progress', 'rating'],
};
const columns: Record<Column, { name: string; width: string }> = {
  progress: { name: 'Progress', width: 'minmax(0, 1fr)' },
  year: { name: 'Year', width: '52px' },
  rating: { name: 'Rating', width: '108px' },
  touched: { name: 'Last change', width: '100px' },
};
/** The views whose entries can differ in Status. In the others the Status control recedes. */
const mixed: ListKey[] = ['paused', 'all'];
const keyOf: Record<ListKey, string> = {
  now: 'watching',
  plan: 'plan_to_watch',
  completed: 'completed',
  dropped: 'dropped',
  paused: 'paused',
  all: 'all',
};
const sortKeys = Object.keys(sorts) as Sort[];

const subOf = (item: Item, list: ListKey) =>
  `${list === 'now' ? (nextUp(item)?.line ?? 'Up to date') : `${item.kind} · ${item.year}`}${
    item.entry?.paused && list !== 'paused' ? ' · Paused' : ''
  }`;

/**
 * The wall: a poster, its title, its Progress, and the Status under it. "More" sits on the poster.
 * The title is the one link of an entry, and it answers a click on the poster too.
 */
function Wall({ rows, list }: { rows: Item[]; list: ListKey }) {
  return (
    <ul className="nb-wall">
      {rows.map((i) => (
        <li key={i.id} className="o-tile">
          <div className="o-tile__poster">
            <Poster item={i} />
            <MoreMenu item={i} />
            {list === 'now' ? <MarkButton item={i} as="round" /> : null}
          </div>
          <MediaLink item={i} className="nb-wall__title">
            <span>{i.title}</span>
          </MediaLink>
          <p className="o-tile__sub">{subOf(i, list)}</p>
          {list === 'plan' ? null : (
            <div className="o-tile__dots">
              {list === 'completed' ? (
                <RatingDots item={i} />
              ) : (
                <ProgressDots item={i} count={i.kind === 'Movie'} />
              )}
            </div>
          )}
          <div className="o-tile__foot">
            <StatusSelect item={i} wide quiet={!mixed.includes(list)} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Cell({ item, column }: { item: Item; column: Column }) {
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

/** Orbit II's capsule rows, with the columns that fit beside the rail. */
function Rows({ rows, list }: { rows: Item[]; list: ListKey }) {
  const shown = columnsOf[list];
  const template = vars({
    '--cols': `minmax(0, 1.3fr) ${shown.map((c) => columns[c].width).join(' ')} 156px ${list === 'now' ? '92px' : '44px'}`,
  });
  return (
    <div className="o-table nb-rows" style={template}>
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
                <span className="o-row__sub">{subOf(i, list)}</span>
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
    </div>
  );
}

/** The Library's counters, repeated small: their home is the Library tile on Home. */
function Counters({ items }: { items: Item[] }) {
  const c = counters(items);
  const stats: [string | number, string][] = [
    [c.episodes, 'Episodes'],
    [c.series, 'Series'],
    [c.movies, 'Movies'],
    [c.averageRating ? c.averageRating.toFixed(1) : '–', 'Avg rating'],
  ];
  return (
    <dl className="nb-rail__stats" aria-label="Your library">
      {stats.map(([value, name]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Lists() {
  const items = useItems();
  const { q, set } = useNav();
  const list = listKeys.find((key) => key === q.list) ?? 'now';
  const sort = sortKeys.find((key) => key === q.sort) ?? 'touched';
  const as = q.as === 'table' ? 'rows' : 'posters';
  const rows = sorted(inList(items, list), sort);
  return (
    <div className="nb-lists">
      <aside className="nb-rail o-night" aria-label="Lists, views and display">
        <h1 className="o-h1">Lists</h1>
        <nav aria-label="Lists" className="nb-views">
          {listKeys.map((key) => (
            <button
              key={key}
              type="button"
              aria-current={list === key ? 'page' : undefined}
              onClick={() => set({ list: key, sort: '' })}
              className="o-view"
            >
              <i className={`o-key o-key--${keyOf[key]}`} />
              {lists[key].name}
              <Count>{inList(items, key).length}</Count>
            </button>
          ))}
        </nav>
        <div className="nb-rail__tools">
          <label className="o-sort">
            <span>Sort by</span>
            <span className="o-sort__pill">
              <select value={sort} onChange={(e) => set({ sort: e.target.value })}>
                {sortKeys.map((key) => (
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
              posters: { name: 'Posters', icon: 'posters' },
              rows: { name: 'Rows', icon: 'rows' },
            }}
            value={as}
            pick={(v) => set({ as: v === 'rows' ? 'table' : '' })}
          />
        </div>
        <Counters items={items} />
      </aside>
      <section className="nb-entries" aria-labelledby="nb-view">
        <h2 id="nb-view" className="o-h2 nb-entries__name">
          <i className={`o-key o-key--${keyOf[list]}`} />
          {lists[list].name}
          <Count>{rows.length}</Count>
        </h2>
        {rows.length === 0 ? (
          <p className="o-quiet o-empty">Nothing here.</p>
        ) : as === 'posters' ? (
          <Wall rows={rows} list={list} />
        ) : (
          <Rows rows={rows} list={list} />
        )}
      </section>
    </div>
  );
}
