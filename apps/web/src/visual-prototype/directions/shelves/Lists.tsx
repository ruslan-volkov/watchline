// PROTOTYPE, throwaway: Shelves' Lists. "Everything" is a shelf per Status; any other view is a wall of
// posters. Posters are the only form: a poster carries its Status as a dot on its corner, and the line
// under it says what the view or the sort is about, so the wall stays a wall.
import { useEffect } from 'react';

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
  Poster,
  ProgressDots,
  RatingDots,
  vars,
} from '../orbit2/parts';
import { CardMenu, Shelf, StatusDot, useKeepFocus } from './parts';

const keyOf: Record<ListKey, string> = {
  now: 'watching',
  plan: 'plan_to_watch',
  completed: 'completed',
  dropped: 'dropped',
  paused: 'paused',
  all: 'all',
};
/** A view holds one Status, and "Everything" splits by it: sorting by Status would do nothing. */
const sortKeys = (Object.keys(sorts) as Sort[]).filter((key) => key !== 'status');
/** A shelf is a taste of its view. Past this, the last place opens the wall. */
const mostOnShelf = 12;

function Counters({ items }: { items: Item[] }) {
  const c = counters(items);
  const stats: [string | number, string][] = [
    [c.episodes, 'Episodes'],
    [c.series, 'Series'],
    [c.movies, 'Movies'],
    [c.averageRating ? c.averageRating.toFixed(1) : '–', 'Average Rating'],
  ];
  return (
    <dl aria-label="Your library" className="ks-stats">
      {stats.map(([value, name], n) => (
        <div key={name} style={vars({ '--c': fade(n / 3) })}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Card({ item, list, sort }: { item: Item; list: ListKey; sort: Sort }) {
  const line =
    list === 'now'
      ? (nextUp(item)?.line ?? 'Up to date')
      : `${item.kind} · ${item.year}${sort === 'touched' ? ` · ${touchedText(item.entry?.touched ?? 0)}` : ''}`;
  const started = item.kind === 'Series' && list !== 'plan' && list !== 'completed';
  return (
    <li className="ks-card">
      <div className="ks-card__poster">
        <MediaLink item={item} label={`${item.title}, ${line}`} className="ks-card__link">
          <Poster item={item} />
        </MediaLink>
        <StatusDot item={item} />
        {list === 'now' ? <MarkButton item={item} as="round" /> : null}
      </div>
      <div className="ks-card__foot">
        <p className="ks-card__title">{item.title}</p>
        <CardMenu item={item} />
      </div>
      <p className="ks-card__line">{line}</p>
      {started ? <ProgressDots item={item} /> : null}
      {item.entry?.rating && list !== 'now' ? <RatingDots item={item} /> : null}
    </li>
  );
}

function StatusShelf({ list, rows, sort }: { list: ListKey; rows: Item[]; sort: Sort }) {
  const { set } = useNav();
  if (!rows.length) return null;
  const { name } = lists[list];
  const open = () => {
    set({ list });
    window.scrollTo(0, 0);
  };
  return (
    <Shelf
      name={name}
      total={rows.length}
      heading={
        <h2 className="o-h2 ks-list-name">
          <i className={`o-key o-key--${keyOf[list]}`} />
          {name}
          <Count>{rows.length}</Count>
        </h2>
      }
      aside={
        <button
          type="button"
          aria-label={`See all ${rows.length} in ${name}`}
          onClick={open}
          className="o-btn ks-all"
        >
          See all
        </button>
      }
    >
      <ul className="ks-cards">
        {rows.slice(0, mostOnShelf).map((item) => (
          <Card key={item.id} item={item} list={list} sort={sort} />
        ))}
        {rows.length > mostOnShelf ? (
          <li className="ks-rest">
            <button type="button" onClick={open}>
              <b>+{rows.length - mostOnShelf}</b>
              See all {name}
            </button>
          </li>
        ) : null}
      </ul>
    </Shelf>
  );
}

export function Lists() {
  const items = useItems();
  const { q, set } = useNav();
  const page = useKeepFocus();
  const list = listKeys.find((key) => key === q.list) ?? 'now';
  const sort = sortKeys.find((key) => key === q.sort) ?? 'touched';
  const rows = sorted(inList(items, list), sort);
  // On a phone the views scroll sideways: bring the open one into sight.
  useEffect(() => {
    const open = page.current?.querySelector<HTMLElement>('.o-view[aria-current]');
    if (open?.parentElement)
      open.parentElement.scrollLeft = list === 'now' ? 0 : open.offsetLeft - 60;
  }, [page, list]);
  return (
    <div ref={page}>
      <section className="ks-head o-night">
        <div className="ks-head__top">
          <h1 tabIndex={-1} className="o-h1">
            Lists
          </h1>
          <Counters items={items} />
        </div>
        <nav aria-label="Lists" className="o-views">
          {listKeys.map((key) => (
            <button
              key={key}
              type="button"
              aria-current={list === key ? 'page' : undefined}
              onClick={() => set({ list: key, sort: '' })}
              onFocus={(e) =>
                e.currentTarget.scrollIntoView({ inline: 'nearest', block: 'nearest' })
              }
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
          {list === 'all' ? 'Everything, by Status' : lists[list].name}
        </h2>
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
      </div>
      {rows.length === 0 ? (
        <p className="o-quiet o-empty">Nothing here.</p>
      ) : list === 'all' ? (
        <div className="ks-stack ks-stack--lists">
          {listKeys
            .filter((key) => key !== 'all')
            .map((key) => (
              <StatusShelf
                key={key}
                list={key}
                rows={sorted(inList(items, key), sort)}
                sort={sort}
              />
            ))}
        </div>
      ) : (
        <ul data-shelf={lists[list].name} className="ks-wall">
          {rows.map((item) => (
            <Card key={item.id} item={item} list={list} sort={sort} />
          ))}
        </ul>
      )}
    </div>
  );
}
