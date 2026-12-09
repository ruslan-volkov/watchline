/** What the results page's address says: the words searched for, if any. */
export interface SearchParams {
  q?: string;
}

/** The results page's path. */
export const SEARCH_PATH = '/search';

/** Reads the results page's address once, at the edge. A missing, blank or non-text `q`
 *  is no search: the page shows Trending. */
export function searchParams(raw: Record<string, unknown>): SearchParams {
  const q = typeof raw.q === 'string' ? raw.q.trim() : '';
  return q ? { q } : {};
}

/** The results page of what is typed in the search field. */
export function searchHref(typed: string) {
  return { to: SEARCH_PATH, search: searchParams({ q: typed }) } as const;
}

/** The router's reading of a query string: every value is text, as typed. The router's
 *  default reads JSON, which turns a search for « 1917 » into a number. */
export function readSearch(queryString: string): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(queryString));
}

/** The router's writing of a query string, the reverse of readSearch. */
export function writeSearch(search: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}
