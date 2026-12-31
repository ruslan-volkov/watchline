import { useNavigate, useRouterState } from '@tanstack/react-router';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useKeyboardShortcuts } from '../account/useKeyboardShortcuts';
import { SEARCH_PATH, searchParams } from './searchParams';
import { addressAfterTyping, fieldAfterAddress } from './searchSync';
import { useDebounced } from './useDebounced';
import { SEARCH_FIELD_ID } from './useSearchKeyboard';

const SETTLE_MS = 250;

export function SearchField() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const shortcuts = useKeyboardShortcuts();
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
      <form onSubmit={onSubmit} className="relative">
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
          aria-keyshortcuts={shortcuts ? '/' : undefined}
          className={`h-11 w-full min-w-0 rounded-full border-2 border-input bg-card px-4 font-semibold text-foreground placeholder:text-muted-foreground max-[599px]:px-3 ${shortcuts ? 'min-[600px]:pr-11' : ''}`}
        />
        {shortcuts ? (
          <span
            aria-hidden="true"
            data-search-hint=""
            className="pointer-events-none absolute top-1/2 right-3 hidden size-6 -translate-y-1/2 place-items-center rounded-md border-2 border-input text-sm font-bold text-muted-foreground before:content-['/'] min-[600px]:grid"
          />
        ) : null}
      </form>
    </search>
  );
}
