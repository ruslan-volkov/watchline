import { useSearch } from '@tanstack/react-router';

import { SearchResults } from '../search/SearchResults';
import { searchParams } from '../search/searchParams';

export function SearchPage() {
  const { q } = searchParams(useSearch({ strict: false }));
  return <SearchResults query={q ?? ''} />;
}
