// PROTOTYPE, throwaway: Media Search of the "programme" direction. The query is the headline.
import { useEffect, useRef } from 'react';

import { type Item, searchTitles, useItems, useNav } from '../../kit';
import { arrive, MediaLink, MoreMenu, Plate, StatusSelect } from './parts';

export function Listing({ items, ranked = false }: { items: Item[]; ranked?: boolean }) {
  return (
    <ol className="p-listing">
      {items.map((i, n) => (
        <li key={i.id}>
          {ranked ? (
            <span aria-hidden="true" className="p-rank">
              {n + 1}
            </span>
          ) : null}
          <Plate item={i} />
          <div className="p-listing-text">
            <h3>
              <MediaLink item={i} />
            </h3>
            <p className="p-line">
              {i.kind}, {i.year}
            </p>
            <div className="p-listing-act">
              <StatusSelect item={i} />
              <MoreMenu item={i} />
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Search() {
  const items = useItems();
  const { q, set } = useNav();
  const input = useRef<HTMLInputElement>(null);
  const query = q.q ?? '';
  const found = searchTitles(items, query);
  useEffect(() => {
    if (arrive.typing) input.current?.focus();
    arrive.typing = false;
  }, []);
  const typed = query.trim();
  return (
    <>
      <h1 className="p-hidden">Search</h1>
      <search className="p-query">
        <input
          ref={input}
          type="search"
          aria-label="Search for a movie or series"
          placeholder="Movie or series"
          value={query}
          onChange={(e) => set({ q: e.target.value })}
        />
      </search>
      <h2 className="p-rubric p-found" aria-live="polite">
        {typed ? (
          <>
            {found.length} {found.length === 1 ? 'title' : 'titles'}
          </>
        ) : (
          'Trending this week'
        )}
      </h2>
      {found.length ? (
        <Listing items={found} ranked={!typed} />
      ) : (
        <p className="p-standfirst p-nothing">
          Nothing called “{typed}”. This prototype holds 61 titles: try “the” or “dune”.
        </p>
      )}
    </>
  );
}
