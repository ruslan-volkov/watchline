import { EntryError } from '@watchline/domain';

/** The web message a toast shows. */
export type ToastMessage =
  | 'toast.changeFailed'
  | 'toast.removed'
  | 'toast.undoFailed'
  | 'toast.cascaded';

export interface Toast {
  id: number;
  message: ToastMessage;
  /** What the message counts, such as the Episodes a Cascade Marked. */
  values?: { count: number };
  /** The label of the toast's button that undoes what it reports, if it has one. */
  action?: 'toast.undo';
}

/** How long a toast stays before it hides itself. */
const SHOWN_FOR_MS = 5_000;

export interface Toasts {
  /** Shows that a change could not be saved, unless the page that asked already explains
   *  it (an `EntryError`, a refusal by the database's rules). */
  failed(error: unknown): void;
  /** Shows that a Media was Removed, with an Undo that runs `undo`, closing the toast of the
   *  Remove before it. `closed` runs once the toast closes, however it closes: after `undo`
   *  when the User takes it. */
  removed(undo: () => void, closed: () => void): void;
  /** Shows that a Cascade Marked `count` Episodes, with an Undo that runs `undo`. */
  cascaded(count: number, undo: () => void): void;
  /** Shows that an Undo the database refused could not put the Media back. Any other
   *  failure already shows through `failed`, from the query cache. */
  undoFailed(error: unknown): void;
  /** Runs a toast's action, once, and closes it. */
  act(id: number): void;
  dismiss(id: number): void;
  getState(): readonly Toast[];
  subscribe(listener: () => void): () => void;
}

/** The toasts the page shows, kept outside React so the query cache can raise them. */
export function createToasts(): Toasts {
  let toasts: readonly Toast[] = [];
  let nextId = 1;
  const actions = new Map<number, () => void>();
  const closeHandlers = new Map<number, () => void>();
  const listeners = new Set<() => void>();

  function set(next: readonly Toast[]) {
    toasts = next;
    for (const listener of listeners) listener();
  }

  function dismiss(id: number) {
    actions.delete(id);
    if (toasts.some((toast) => toast.id === id)) set(toasts.filter((toast) => toast.id !== id));
    const closed = closeHandlers.get(id);
    closeHandlers.delete(id);
    closed?.();
  }

  function show(
    message: ToastMessage,
    action?: () => void,
    values?: Toast['values'],
    closed?: () => void,
  ) {
    const toast: Toast = {
      id: nextId++,
      message,
      ...(action ? { action: 'toast.undo' } : {}),
      ...(values ? { values } : {}),
    };
    if (action) actions.set(toast.id, action);
    if (closed) closeHandlers.set(toast.id, closed);
    set([...toasts, toast]);
    setTimeout(() => dismiss(toast.id), SHOWN_FOR_MS);
  }

  return {
    failed(error) {
      if (error instanceof EntryError) return;
      console.warn('[change failed]', error);
      show('toast.changeFailed');
    },
    removed(undo, closed) {
      // One Remove waits at a time (ADR 0014): the next one has sent it.
      for (const toast of toasts) if (toast.message === 'toast.removed') dismiss(toast.id);
      show('toast.removed', undo, undefined, closed);
    },
    cascaded(count, undo) {
      show('toast.cascaded', undo, { count });
    },
    undoFailed(error) {
      if (error instanceof EntryError) show('toast.undoFailed');
    },
    act(id) {
      const action = actions.get(id);
      actions.delete(id);
      action?.();
      dismiss(id);
    },
    dismiss,
    getState: () => toasts,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
