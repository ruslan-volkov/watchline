import { useEffect } from 'react';

import { browserPreferences } from '../account/browserPreferences';
import { isSearchShortcut, type ResultFocus, resultAfterKey } from './keyboard';

export const SEARCH_FIELD_ID = 'media-search';

export const RESULT_ATTRIBUTE = 'data-search-result';

const results = () => [...document.querySelectorAll<HTMLElement>(`[${RESULT_ATTRIBUTE}]`)];
const field = () => document.getElementById(SEARCH_FIELD_ID) as HTMLInputElement | null;

function focusNow(list: HTMLElement[]): ResultFocus {
  const active = document.activeElement as HTMLElement | null;
  if (active && active === field()) return 'field';
  const index = active ? list.indexOf(active) : -1;
  return index === -1 ? null : index;
}

export function useSearchKeyboard() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        browserPreferences.shortcuts() &&
        isSearchShortcut({ ...event, key: event.key, target })
      ) {
        event.preventDefault();
        field()?.focus();
        field()?.select();
        return;
      }
      const list = results();
      const next = resultAfterKey({ key: event.key, current: focusNow(list), count: list.length });
      if (next === null) return;
      event.preventDefault();
      if (next === 'field') field()?.focus();
      else list[next]?.focus();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
}
