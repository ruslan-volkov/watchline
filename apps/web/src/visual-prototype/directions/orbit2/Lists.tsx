// PROTOTYPE, throwaway: Orbit II's Lists. The Library's counters are four dots of the fading arm, each
// 1.2 times smaller than the one before; the six views are pills; the entries are capsule rows or
// posters with their Progress as dots. A view that holds one Status draws the Status control quietly.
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
  MarkButton,
  MediaLink,
  MoreMenu,
  Poster,
  ProgressDots,
  RatingDots,
  SortPicker,
  seasonBeside,
  StatusSelect,
  Switch,
  vars,
} from './parts';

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
/** The dot each view carries: its Status's colour. */
/** The views whose rows can differ in Status. In the others the Status control recedes. */
const mixed: ListKey[] = ['paused', 'all'];
const keyOf: Record<ListKey, string> = {
  now: 'watching',
  plan: 'plan_to_watch',
  completed: 'completed',
  dropped: 'dropped',
  paused: 'paused',
  all: 'all',
};

function Counters({ items }: { items: Item[] }) {
  const c = counters(items);
  const stats: [string | number, string, string?][] = [
    [c.episodes, 'Episodes'],
    [c.series, 'Series'],
    [c.movies, 'Movies'],
    [c.averageRating ? c.averageRating.toFixed(1) : '–', 'Rating', 'Avg '],
  ];
  return (
    <dl className="o-stats" aria-label="Your library">
      {stats.map(([value, name, before], n) => (
        <div
          key={name}
          className="o-stat"
          style={vars({ '--k': +(1 / 1.2 ** n).toFixed(3), '--c': fade(n / 3), '--n': n })}
        >
          <dt>
            {before ? <span className="o-stat__long">{before}</span> : null}
            {name}
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** `beside` is the columns of the row: with "Next episode" among them the Season is already named. */
function Cell({ item, column, beside }: { item: Item; column: Column; beside: Column[] }) {
  if (column === 'next')
    return <span className="o-cell o-cell--text">{nextUp(item)?.line ?? 'Up to date'}</span>;
  if (column === 'progress')
    return (
      <span className="o-cell">
        <ProgressDots
          item={item}
          season={beside.includes('next') ? seasonBeside(nextUp(item)?.line) : 'named'}
        />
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
              <Cell key={c} item={i} column={c} beside={shown} />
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

function Posters({ rows, list }: { rows: Item[]; list: ListKey }) {
  return (
    <ul className="o-grid">
      {rows.map((i) => (
        <li key={i.id} className="o-tile">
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
          <div className="o-tile__dots">
            <ProgressDots
              item={i}
              season={list === 'now' ? seasonBeside(nextUp(i)?.line) : 'named'}
            />
            {i.entry?.rating ? <RatingDots item={i} /> : null}
          </div>
          <div className="o-tile__foot">
            <StatusSelect item={i} wide quiet={!mixed.includes(list)} />
            <MoreMenu item={i} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Lists() {
  const items = useItems();
  const { q, set } = useNav();
  const list = listKeys.find((key) => key === q.list) ?? 'now';
  const sort = (Object.keys(sorts) as Sort[]).find((key) => key === q.sort) ?? 'touched';
  const as = q.as === 'posters' ? 'posters' : 'rows';
  const rows = sorted(inList(items, list), sort);
  return (
    <>
      <section className="o-libhead o-night">
        <div className="o-libhead__top">
          <div>
            <p className="o-accent o-libhead__eyebrow">Everything you keep</p>
            <h1 className="o-h1 o-h1--big">Lists</h1>
          </div>
          <Counters items={items} />
        </div>
        <nav aria-label="Lists" className="o-views">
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
      </section>
      <div className="o-toolbar">
        <h2 className="o-h2 o-toolbar__name">
          <i className={`o-key o-key--${keyOf[list]}`} />
          {lists[list].name}
        </h2>
        <SortPicker value={sort} choices={sorts} pick={(key) => set({ sort: key })} />
        <Switch
          label="Show as"
          options={{
            rows: { name: 'Rows', icon: 'rows' },
            posters: { name: 'Posters', icon: 'posters' },
          }}
          value={as}
          pick={(v) => set({ as: v === 'posters' ? 'posters' : '' })}
        />
      </div>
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
