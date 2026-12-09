import { type SearchParams, searchHref } from './searchParams';

// The search field and the results page's address are kept in step through `sent`: the
// query the field last put in the address, or last read from it.

/**
 * Where the address goes once the typing has settled, or null to leave it. Starting a
 * search from another page adds a page to the history; refining it on the results page
 * replaces the address, so Back leaves search instead of stepping through each word.
 */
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

/** What the field shows after the results page's address changed, or null to keep what
 *  the User is typing: Back and a reload restore the query, the field's own change does not
 *  overwrite the letters typed since. */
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
