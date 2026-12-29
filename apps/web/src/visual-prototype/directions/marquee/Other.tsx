// PROTOTYPE, throwaway: B "Marquee". Media Search, and the pages that are on the phone for now.
import { Mark, searchTitles, useItems, useNav } from '../../kit';
import { WallCard } from './parts';

export function Search() {
  const { q } = useNav();
  const items = useItems();
  const query = (q.q ?? '').trim();
  const found = searchTitles(items, query);
  return (
    <div className="mq-wrap mq-page">
      <p className="mq-label mq-pagehead-date">
        {query ? `${found.length} ${found.length === 1 ? 'title' : 'titles'}` : 'Media Search'}
      </p>
      <h1 className="mq-title">
        {query ? (
          <>
            Results for <q>{query}</q>
          </>
        ) : (
          'Trending this week'
        )}
      </h1>
      {found.length ? (
        <ul className="mq-wall">
          {found.map((i, n) => (
            <WallCard
              key={i.id}
              item={i}
              rank={query ? undefined : n + 1}
              line={`${i.kind} · ${i.year}`}
            />
          ))}
        </ul>
      ) : (
        <p className="mq-lede">
          Nothing by that name among the {items.length} titles here. Try “the” or “dune”.
        </p>
      )}
    </div>
  );
}

export function Soon() {
  const { page } = useNav();
  const friends = page === 'friends';
  return (
    <div className="mq-wrap mq-page mq-soon-page">
      <Mark className="mq-soon-mark" ground="dark" />
      <p className="mq-label mq-pagehead-date">Coming to the web</p>
      <h1 className="mq-title">{friends ? 'Friends' : 'Recommendations'}</h1>
      <p className="mq-lede">On the phone app for now, and coming to the web.</p>
    </div>
  );
}
