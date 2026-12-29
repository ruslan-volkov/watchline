// PROTOTYPE, throwaway: Console's Media Search, the same rows as Lists with the Status to add from.
import { searchTitles, useItems } from '../../kit';
import { rail, useDesk, usePlace } from './model';
import { SearchField } from './Navigation';
import { MoreMenu, Poster, StatusSelect, TitleButton } from './parts';

export function Search() {
  const { q, openId } = usePlace();
  const narrow = rail.use();
  const desk = useDesk();
  const Title = openId ? 'h2' : 'h1';
  const query = (q.q ?? '').trim();
  const found = searchTitles(useItems(), query).length;
  return (
    <>
      {narrow || !desk ? (
        <div className="own-search">
          <SearchField autoFocus={!openId} />
        </div>
      ) : null}
      <div className="bar">
        <Title>
          {query ? `Results for “${query}”` : 'Trending this week'}{' '}
          {query ? <span>{found}</span> : null}
        </Title>
      </div>
      <Results query={query} />
    </>
  );
}

export function Results({ query }: { query: string }) {
  const { openId } = usePlace();
  const found = searchTitles(useItems(), query);
  return (
    <>
      <p role="status" className="hidden-text">
        {query ? `${found.length} titles` : ''}
      </p>
      {found.length ? (
        <table className="table" data-list="search">
          <caption className="hidden-text">{query ? 'Results' : 'Trending'}</caption>
          <thead>
            <tr>
              <th scope="col" className="col-title">
                Title
              </th>
              <th scope="col" className="col-kind">
                Type
              </th>
              <th scope="col" className="col-year">
                Year
              </th>
              <th scope="col" className="col-genres">
                Genres
              </th>
              <th scope="col" className="col-status">
                Status
              </th>
              <th scope="col" className="col-do">
                <span className="hidden-text">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {found.map((item) => (
              <tr key={item.id} data-row="" data-selected={openId === item.id || undefined}>
                <td className="col-title">
                  <span className="lead-cell">
                    <Poster item={item} />
                    <span className="what">
                      <TitleButton item={item} />
                      <span className="line">
                        {item.kind} · {item.year}
                      </span>
                    </span>
                  </span>
                </td>
                <td className="col-kind">
                  <span className="soft">{item.kind}</span>
                </td>
                <td className="col-year">
                  <span className="soft">{item.year}</span>
                </td>
                <td className="col-genres">
                  <span className="soft">{item.genres.join(', ')}</span>
                </td>
                <td className="col-status">
                  <StatusSelect item={item} />
                </td>
                <td className="col-do">
                  <span className="do">
                    <MoreMenu item={item} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="none-here">
          No title matches. This prototype holds 61 titles: try “the” or “dune”.
        </p>
      )}
    </>
  );
}
