import { useSearch } from '@tanstack/react-router';

import { SearchResults } from '../search/SearchResults';
import { searchParams } from '../search/searchParams';

/** `/search?q=…`: the results of a Media Search, or Trending with no query. Its address
 *  keeps the query, so Back and a reload come back to the same results. */
export function SearchPage() {
  const { q } = searchParams(useSearch({ strict: false }));
  return <SearchResults query={q ?? ''} />;
}
