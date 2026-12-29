// PROTOTYPE, throwaway: Agenda's Lists. Posters first, rows behind the switch (`as=table`). The page
// head is Home's: one quiet line over the heading (here the Library's counters), the switch on the
// right. The six views are one strip of tabs, each with its count. A poster carries only what its
// view needs, and in a view that holds one Status the Status control is plain text.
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
const columns: Record<Column, { name: string; width: string }> = {
  next: { name: 'Next episode', width: 'minmax(0, 1fr)' },
  progress: { name: 'Progress', width: 'minmax(0, 1.150fr)' },
  year: { name: 'Year', width: '52px' },
  rating: { name: 'Rating', width: '108px' },
  touched: { name: 'Last change', width: '100px' },
};
/** The views whose entries can differ in Status. In the others the Status control recedes. */
const mixed: ListKey[] = ['paused', 'all'];

/** The Library's counters as one line: a dot of the fading arm, the number, its name. */
function Counters({ items }: { items: Item[] }) {
  const c = counters(items);
  const stats: [string | number, string][] = [
    [c.episodes, 'episodes'],
    [c.series, 'series'],
    [c.movies, 'movies'],
    [c.averageRating ? c.averageRating.toFixed(1) : '–', 'average rating'],
  ];
  return (
    <dl className="ja-stats" aria-label="Your library">
      {stats.map(([value, name], n) => (
        <div key={name} className="ja-stat" style={vars({ '--c': fade(n / 3) })}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The one line of dots under a poster: the Progress of a Series someone has started and not
 * finished, else the Rating when there is one (and always in Completed, where it is the point).
 */
function tileDots(item: Item, list: ListKey) {
  const { entry } = item;
  const started =
    item.kind === 'Series' &&
    entry?.status !== 'completed' &&
    (entry?.status !== 'plan_to_watch' || entry.watched > 0);
  if (started) return <ProgressDots item={item} />;
  if (entry?.rating || list === 'completed') return <RatingDots item={item} />;
  return null;
}

function Posters({ rows, list }: { rows: Item[]; list: ListKey }) {
  return (
    <ul className="o-grid ja-wall">
      {rows.map((i) => {
        const dots = tileDots(i, list);
        return (
          <li key={i.id} className="o-tile ja-tile">
            <div className="o-tile__poster">
              <MediaLink item={i} label={i.title} className="o-tile__link">
                <Poster item={i} />
              </MediaLink>
              {list === 'now' ? <MarkButton item={i} as="round" /> : null}
            </div>
            <MediaLink item={i} className="o-tile__title" />
            <p className="o-tile__sub">
              {list === 'now' ? (nextUp(i)?.line ?? 'Up to date') : `${i.kind} · ${i.year}`}
              {i.entry?.paused && list !== 'paused' ? ' · Paused' : ''}
            </p>
            {dots ? <div className="o-tile__dots">{dots}</div> : null}
            <div className="o-tile__foot">
              <StatusSelect item={i} wide quiet={!mixed.includes(list)} />
              <MoreMenu item={i} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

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

/** Orbit II's capsule rows, as they are. */
function Rows({ rows, list }: { rows: Item[]; list: ListKey }) {
  const shown = columnsOf[list];
  const template = vars({
    '--cols': `minmax(0, 1.350fr) ${shown.map((c) => columns[c].width).join(' ')} 156px ${list === 'now' ? '92px' : '44px'}`,
  });
  return (
    <div className="o-table" style={template}>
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
    </div>
  );
}

export function Lists() {
  const items = useItems();
  const { q, set } = useNav();
  const list = listKeys.find((key) => key === q.list) ?? 'now';
  const sort = (Object.keys(sorts) as Sort[]).find((key) => key === q.sort) ?? 'touched';
  const as = q.as === 'table' ? 'rows' : 'posters';
  const rows = sorted(inList(items, list), sort);
  return (
    <>
      <div className="o-pagehead ja-head">
        <div>
          <Counters items={items} />
          <h1 className="o-h1">Lists</h1>
        </div>
        <div className="ja-tools">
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
              posters: { name: 'Posters', icon: 'posters' },
              rows: { name: 'Rows', icon: 'rows' },
            }}
            value={as}
            pick={(v) => set({ as: v === 'rows' ? 'table' : '' })}
          />
        </div>
      </div>
      <nav aria-label="Lists" className="ja-tabs">
        {listKeys.map((key) => (
          <button
            key={key}
            type="button"
            aria-current={list === key ? 'page' : undefined}
            onClick={() => set({ list: key, sort: '' })}
            className="ja-tab"
          >
            {lists[key].name}
            <Count>{inList(items, key).length}</Count>
          </button>
        ))}
      </nav>
      <h2 className="o-sr">{lists[list].name}</h2>
      {rows.length === 0 ? (
        <p className="o-quiet o-empty">Nothing here.</p>
      ) : as === 'posters' ? (
        <Posters rows={rows} list={list} />
      ) : (
        <Rows rows={rows} list={list} />
      )}
    </>
  );
}
