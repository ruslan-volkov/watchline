export interface KeyPress {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: { tagName: string; isContentEditable: boolean } | null;
}

const TYPING_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function isSearchShortcut(press: KeyPress): boolean {
  if (press.key !== '/' || press.ctrlKey || press.metaKey || press.altKey) return false;
  const target = press.target;
  return !target || (!TYPING_TAGS.has(target.tagName) && !target.isContentEditable);
}

export type ResultFocus = 'field' | number | null;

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
