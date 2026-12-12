export interface SearchParams {
  q?: string;
}

export const SEARCH_PATH = '/search';

export function searchParams(raw: Record<string, unknown>): SearchParams {
  const q = typeof raw.q === 'string' ? raw.q.trim() : '';
  return q ? { q } : {};
}

export function searchHref(typed: string) {
  return { to: SEARCH_PATH, search: searchParams({ q: typed }) } as const;
}

export function readSearch(queryString: string): Record<string, string> {
  return Object.fromEntries(new URLSearchParams(queryString));
}

export function writeSearch(search: Record<string, unknown>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    if (value !== undefined && value !== null) params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}
