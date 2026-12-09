import { SearchResults } from '../search/SearchResults';

/** The first signed-in page: Trending, as the empty search field shows. */
export function HomePage() {
  return <SearchResults query="" />;
}
