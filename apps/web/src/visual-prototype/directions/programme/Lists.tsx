// PROTOTYPE, throwaway: Lists of the "programme" direction. A typeset index, and nothing else.
import { useState } from 'react';

import {
  counters,
  inList,
  type Item,
  type ListKey,
  listKeys,
  lists,
  type Sort,
  sorted,
  sorts,
  touchedText,
  useItems,
  useNav,
} from '../../kit';
import { Leader, MediaLink, MoreMenu, Plate, Progress, StatusSelect } from './parts';

function Colophon({ items }: { items: Item[] }) {
  const n = counters(items);
  const figures = [
    [n.movies, 'Movies'],
    [n.series, 'Series'],
    [n.episodes, 'Episodes'],
    [n.averageRating?.toFixed(1) ?? '–', 'Average rating'],
  ];
  return (
    <dl className="p-colophon">
      {figures.map(([figure, name]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{figure}</dd>
        </div>
      ))}
    </dl>
  );
}

function Contents({ items, list }: { items: Item[]; list: ListKey }) {
  const { set } = useNav();
  return (
    <nav aria-label="Lists">
      <ul className="p-contents">
        {listKeys.map((key) => (
          <li key={key}>
            <button
              type="button"
              aria-current={key === list ? 'true' : undefined}
              onClick={() => set({ list: key })}
            >
              <span>{lists[key].name}</span>
              <Leader />
              <span className="p-figures">{inList(items, key).length}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The letter, the year or the rating a run of rows shares, set once in the margin of the table. */
const runs: Partial<Record<Sort, (i: Item) => string>> = {
  title: (i) => i.title[0].normalize('NFD')[0].toUpperCase(),
  year: (i) => String(i.year),
  rating: (i) => (i.entry?.rating ? `${i.entry.rating}` : '–'),
};

const columns: { sort: Sort; name: string; className: string }[] = [
  { sort: 'title', name: 'Title', className: 'p-col-title' },
  { sort: 'year', name: 'Year', className: 'p-col-year' },
  { sort: 'progress', name: 'Progress', className: 'p-col-progress' },
  { sort: 'rating', name: 'Rating', className: 'p-col-rating' },
  { sort: 'touched', name: 'Last change', className: 'p-col-touched' },
  { sort: 'status', name: 'Status', className: 'p-col-status' },
];

export function Lists() {
  const items = useItems();
  const { q, set } = useNav();
  const [shown, setShown] = useState<string | null>(null);
  const list = listKeys.find((k) => k === q.list) ?? 'now';
  const sort = (Object.keys(sorts) as Sort[]).find((s) => s === q.sort) ?? 'touched';
  const reversed = q.dir === 'back';
  const rows = sorted(inList(items, list), sort, reversed);
  const plate = rows.find((i) => i.id === shown) ?? rows[0];
  const run = runs[sort];
  const press = (next: Sort) => set({ sort: next, dir: next === sort && !reversed ? 'back' : '' });
  return (
    <>
      <Colophon items={items} />
      <div className="p-lists">
        <div className="p-lists-margin">
          <Contents items={items} list={list} />
          {plate ? (
            <div aria-hidden="true" className="p-figure">
              <Plate item={plate} />
              <p>{plate.title}</p>
            </div>
          ) : null}
        </div>
        <section>
          <header className="p-listhead">
            <h1 className="p-headline">{lists[list].name}</h1>
            <label className="p-sort">
              Sort by
              <select value={sort} onChange={(e) => set({ sort: e.target.value, dir: '' })}>
                {(Object.keys(sorts) as Sort[]).map((s) => (
                  <option key={s} value={s}>
                    {sorts[s]}
                  </option>
                ))}
              </select>
            </label>
          </header>
          {rows.length ? (
            <table className={`p-index ${run ? 'p-has-runs' : ''}`}>
              <caption className="p-hidden">{lists[list].name}</caption>
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th
                      key={c.sort}
                      scope="col"
                      className={c.className}
                      aria-sort={
                        c.sort === sort ? (reversed ? 'descending' : 'ascending') : undefined
                      }
                    >
                      <button type="button" onClick={() => press(c.sort)}>
                        {c.name}
                        <span aria-hidden="true">
                          {c.sort === sort ? (reversed ? '↑' : '↓') : ''}
                        </span>
                      </button>
                    </th>
                  ))}
                  <td className="p-col-more" />
                </tr>
              </thead>
              <tbody>
                {rows.map((i, n) => {
                  const here = run?.(i);
                  const opens = here && (n === 0 || run?.(rows[n - 1]) !== here);
                  return (
                    <tr
                      key={i.id}
                      className={opens ? 'p-run-opens' : ''}
                      onPointerEnter={() => setShown(i.id)}
                      onFocus={() => setShown(i.id)}
                    >
                      <th scope="row" className="p-col-title">
                        {opens ? (
                          <span aria-hidden="true" className="p-run">
                            {here}
                          </span>
                        ) : null}
                        <MediaLink item={i} />
                        {'\u2002'}
                        <span className="p-kind">{i.kind}</span>
                      </th>
                      <td className="p-col-year">{i.year}</td>
                      <td className="p-col-progress">
                        <Progress item={i} />
                      </td>
                      <td className="p-col-rating">
                        {i.entry?.rating ? (
                          <>
                            <span className="p-hidden">Rated </span>
                            {i.entry.rating}
                            <span aria-hidden="true" className="p-star-small">
                              ★
                            </span>
                          </>
                        ) : (
                          <span className="p-none">–</span>
                        )}
                      </td>
                      <td className="p-col-touched">{touchedText(i.entry?.touched ?? 0)}</td>
                      <td className="p-col-status">
                        <StatusSelect item={i} />
                      </td>
                      <td className="p-col-more">
                        <MoreMenu item={i} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="p-standfirst">Nothing here yet.</p>
          )}
        </section>
      </div>
    </>
  );
}
