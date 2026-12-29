// PROTOTYPE, throwaway: B "Marquee". Lists: a ticket stub with the Library's counters, the six
// views set like a cinema's listing, and a wall of posters.
import {
  counters,
  inList,
  type Item,
  type ListKey,
  listKeys,
  lists,
  Mark,
  nextUp,
  type Sort,
  sorted,
  sorts,
  useItems,
  useNav,
} from '../../kit';
import { canMark, Icon, MarkButton, PageLink, Progress, Stars, WallCard } from './parts';

/** The line under a title says what matters in that view. */
function Line({ item, list }: { item: Item; list: ListKey }) {
  const { entry } = item;
  const next = nextUp(item);
  if (list === 'now' || (list === 'paused' && item.kind === 'Series'))
    return (
      <>
        {canMark(item) ? <span className="mq-dot-out" title="Out now" aria-hidden="true" /> : null}
        {item.kind === 'Movie' ? 'Movie' : (next?.line ?? 'Up to date')}
      </>
    );
  return (
    <>
      {item.kind} · {item.year}
      {entry?.rating ? (
        <>
          {' · '}
          <Stars item={item} />
        </>
      ) : null}
    </>
  );
}

function OnPoster({ item, list }: { item: Item; list: ListKey }) {
  const { entry } = item;
  const started = item.kind === 'Series' && entry && entry.status !== 'completed';
  return (
    <>
      {entry?.paused && list !== 'paused' ? <span className="mq-chip">Paused</span> : null}
      {list === 'now' ? (
        <span className="mq-card-lamp">
          <MarkButton item={item} look="bulb" />
        </span>
      ) : null}
      {started && (entry.watched > 0 || list === 'now') ? (
        <span className="mq-card-progress">
          <Progress item={item} />
        </span>
      ) : null}
    </>
  );
}

export function Lists() {
  const items = useItems();
  const { q, set } = useNav();
  const list = listKeys.find((key) => key === q.list) ?? 'now';
  const sort = (Object.keys(sorts) as Sort[]).find((key) => key === q.sort) ?? 'touched';
  const rows = sorted(inList(items, list), sort);
  const { movies, series, episodes, averageRating } = counters(items);
  const stub: [string, string][] = [
    ['Movies', String(movies)],
    ['Series', String(series)],
    ['Episodes', String(episodes)],
    ['Average rating', averageRating ? averageRating.toFixed(1) : 'None'],
  ];
  return (
    <div className="mq-wrap mq-lists">
      <header className="mq-ticket mq-night">
        <div className="mq-ticket-stub">
          <Mark className="mq-ticket-mark" />
          <div>
            <p className="mq-label">Your library</p>
            <h1 className="mq-title">Lists</h1>
          </div>
        </div>
        <dl className="mq-ticket-counts">
          {stub.map(([name, value]) => (
            <div key={name}>
              <dt className="mq-label">{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <nav aria-label="Lists" className="mq-views">
        {listKeys.map((key) => (
          <PageLink
            key={key}
            page="lists"
            q={{ ...q, list: key, sort: '' }}
            className="mq-view"
            current={list === key ? 'true' : undefined}
          >
            {lists[key].name}
            <span className="mq-view-count">{inList(items, key).length}</span>
          </PageLink>
        ))}
      </nav>

      <div className="mq-toolbar">
        <h2 className="mq-toolbar-count">
          <span className="mq-sr">{lists[list].name}, </span>
          {rows.length} {rows.length === 1 ? 'title' : 'titles'}
        </h2>
        <label className="mq-sort">
          <span>Sort by</span>
          <span className="mq-select">
            <select value={sort} onChange={(event) => set({ sort: event.target.value })}>
              {(Object.keys(sorts) as Sort[]).map((key) => (
                <option key={key} value={key}>
                  {sorts[key]}
                </option>
              ))}
            </select>
            <Icon name="chevron" className="mq-status-chevron" />
          </span>
        </label>
      </div>

      {rows.length ? (
        <ul className="mq-wall">
          {rows.map((i) => (
            <WallCard
              key={i.id}
              item={i}
              line={<Line item={i} list={list} />}
              onPoster={<OnPoster item={i} list={list} />}
            />
          ))}
        </ul>
      ) : (
        <p className="mq-quiet">Nothing here.</p>
      )}
    </div>
  );
}
