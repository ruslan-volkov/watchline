/** The parts of a key press the shortcuts look at. */
export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: { tagName: string; isContentEditable: boolean } | null;
}

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/** Whether a key press is `/` asking for the search field: not while the User types in
 *  another field, and not as part of a browser shortcut. */
export function isSearchShortcut(press: KeyPress): boolean {
  if (press.key !== '/' || press.ctrlKey || press.metaKey || press.altKey) return false;
  const target = press.target;
  return !target || (!TYPING_TAGS.has(target.tagName) && !target.isContentEditable);
}

/** Where focus is among the results: the search field, a result's index, or elsewhere. */
export type ResultFocus = 'field' | number | null;

/**
 * Where an arrow key moves focus: down from the search field to the first result, then
 * through the results, and up from the first back to the field. Null when the key does
 * not move it.
 */
export function resultAfterKey({
  key,
  current,
  count,
}: {
  key: string;
  current: ResultFocus;
  count: number;
}): ResultFocus {
  if (count === 0 || current === null) return null;
  if (key === 'ArrowDown') return current === 'field' ? 0 : Math.min(current + 1, count - 1);
  if (key === 'ArrowUp' && current !== 'field') return current === 0 ? 'field' : current - 1;
  return null;
}
