import { type SearchParams, searchHref } from './searchParams';

export type SearchMove =
  | { kind: 'search'; query: string; replace: boolean }
  | { kind: 'leave' }
  | { kind: 'forget' };

export function moveAfterTyping({
  typed,
  sent,
  onResultsPage,
}: {
  typed: string;
  sent: string;
  onResultsPage: boolean;
}): SearchMove | null {
  const query = searchHref(typed).search.q ?? '';
  if (query === sent) return null;
  if (query === '') return { kind: onResultsPage ? 'leave' : 'forget' };
  return { kind: 'search', query, replace: onResultsPage && sent !== '' };
}

export function fieldAfterAddress({
  address,
  sent,
}: {
  address: SearchParams;
  sent: string;
}): string | null {
  const q = address.q ?? '';
  return q === sent ? null : q;
}
