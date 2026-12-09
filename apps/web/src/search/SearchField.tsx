import { useNavigate, useRouterState } from '@tanstack/react-router';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SEARCH_PATH, searchParams } from './searchParams';
import { addressAfterTyping, fieldAfterAddress } from './searchSync';
import { useDebounced } from './useDebounced';
import { SEARCH_FIELD_ID } from './useSearchKeyboard';

/** How long the typing must pause before the results follow it. */
const SETTLE_MS = 250;

/**
 * The top bar's Media Search field. What is typed reaches the results page's address
 * (`/search?q=…`) once the typing pauses, and Enter sends it at once; Back and a reload put
 * the address's query back in the field.
 */
export function SearchField() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useRouterState({ select: (state) => state.location });
  const onResultsPage = location.pathname === SEARCH_PATH;
  const addressQuery = onResultsPage
    ? (searchParams(location.search as Record<string, unknown>).q ?? '')
    : null;

  const [typed, setTyped] = useState(addressQuery ?? '');
  const sent = useRef(addressQuery ?? '');
  const settled = useDebounced(typed, SETTLE_MS);
  const onResults = useRef(onResultsPage);
  useEffect(() => {
    onResults.current = onResultsPage;
  });

  useEffect(() => {
    if (addressQuery === null) return;
    const shown = fieldAfterAddress({ address: { q: addressQuery }, sent: sent.current });
    if (shown === null) return;
    sent.current = shown;
    setTyped(shown);
  }, [addressQuery]);

  // Reads the page through a ref: arriving on another page must not send the query again.
  const send = useCallback(
    (query: string) => {
      const next = addressAfterTyping({
        typed: query,
        sent: sent.current,
        onResultsPage: onResults.current,
      });
      if (!next) return;
      sent.current = next.search.q ?? '';
      void navigate(next);
    },
    [navigate],
  );
  useEffect(() => send(settled), [send, settled]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    send(typed);
  };

  return (
    <search className="min-w-0 flex-1">
      <form onSubmit={onSubmit}>
        <label htmlFor={SEARCH_FIELD_ID} className="sr-only">
          {t('search.label')}
        </label>
        <input
          id={SEARCH_FIELD_ID}
          type="search"
          autoComplete="off"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder={t('search.placeholder')}
          aria-keyshortcuts="/"
          className="w-full min-w-0 rounded border border-border bg-surfaceAlt px-md py-sm text-textPrimary placeholder:text-textMeta"
        />
      </form>
    </search>
  );
}
