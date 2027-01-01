import { ROW_SELECTOR, rowIdOf } from './markTarget';

const lost = () => {
  const active = document.activeElement;
  return !active || active === document.body || !active.isConnected;
};

function focusable(row: Element | null | undefined) {
  return row?.querySelector<HTMLElement>('a[href], button') ?? null;
}

export function focusAfterMark(check: HTMLElement) {
  const list = check.closest('section, aside');
  const row = check.closest(ROW_SELECTOR);
  const rows = list ? [...list.querySelectorAll(ROW_SELECTOR)] : [];
  const ids = (row ? rows.slice(rows.indexOf(row)) : rows).flatMap((r) => rowIdOf(r) ?? []);
  const headingId = list?.getAttribute('aria-labelledby');

  const heading = () => {
    const found =
      (headingId ? document.getElementById(headingId) : null) ?? document.querySelector('h1');
    if (found && !found.hasAttribute('tabindex')) found.tabIndex = -1;
    return found;
  };

  const target = (): HTMLElement | null => {
    if (check.isConnected) return check;
    const scope = list?.isConnected ? list : document;
    for (const id of ids) {
      const next = focusable(
        [...scope.querySelectorAll(ROW_SELECTOR)].find((found) => rowIdOf(found) === id),
      );
      if (next) return next;
    }
    return heading();
  };

  return {
    check,
    target,
    restore() {
      if (lost()) target()?.focus();
    },
  };
}

export type MarkFocus = ReturnType<typeof focusAfterMark>;
