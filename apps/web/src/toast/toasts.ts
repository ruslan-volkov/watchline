import { EntryError } from '@watchline/domain';

export type ToastMessage =
  | 'toast.changeFailed'
  | 'toast.removed'
  | 'toast.undoFailed'
  | 'toast.cascaded'
  | 'shared:feedback.thanks';

export interface Toast {
  id: number;
  message: ToastMessage;
  values?: { count: number };
  action?: 'toast.undo';
}

const SHOWN_FOR_MS = 5_000;

export interface Toasts {
  failed(error: unknown): void;
  removed(undo: () => void, closed: () => void): () => void;
  cascaded(count: number, undo: () => void): void;
  undoFailed(error: unknown): void;
  feedbackSent(): void;
  act(id: number): void;
  dismiss(id: number): void;
  getState(): readonly Toast[];
  subscribe(listener: () => void): () => void;
}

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
    const holdsARemove = message === 'toast.removed';
    const toast: Toast = {
      id: nextId++,
      message,
      ...(action ? { action: 'toast.undo' } : {}),
      ...(values ? { values } : {}),
    };
    if (action) actions.set(toast.id, action);
    if (closed) closeHandlers.set(toast.id, closed);
    set([...toasts, toast]);
    if (!holdsARemove) setTimeout(() => dismiss(toast.id), SHOWN_FOR_MS);
    return toast.id;
  }

  function closeEvery(message: ToastMessage) {
    for (const toast of toasts) if (toast.message === message) dismiss(toast.id);
  }

  return {
    failed(error) {
      if (error instanceof EntryError) return;
      console.warn('[change failed]', error);
      show('toast.changeFailed');
    },
    removed(undo, closed) {
      closeEvery('toast.removed');
      const id = show('toast.removed', undo, undefined, closed);
      return () => dismiss(id);
    },
    cascaded(count, undo) {
      show('toast.cascaded', undo, { count });
    },
    undoFailed(error) {
      if (error instanceof EntryError) show('toast.undoFailed');
    },
    feedbackSent() {
      show('shared:feedback.thanks');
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
