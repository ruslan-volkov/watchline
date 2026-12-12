import { type SearchParams, searchHref } from './searchParams';

export function addressAfterTyping({
  typed,
  sent,
  onResultsPage,
}: {
  typed: string;
  sent: string;
  onResultsPage: boolean;
}) {
  const href = searchHref(typed);
  if ((href.search.q ?? '') === sent) return null;
  return { ...href, replace: onResultsPage };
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
