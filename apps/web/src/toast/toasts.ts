import { EntryError } from '@watchline/domain';

/** The web message a toast shows. */
export type ToastMessage = 'toast.changeFailed';

export interface Toast {
  id: number;
  message: ToastMessage;
}

/** How long a toast stays before it hides itself. */
const SHOWN_FOR_MS = 5_000;

export interface Toasts {
  /** Shows that a change could not be saved, unless the page that asked already explains
   *  it (an `EntryError`, a refusal by the database's rules). */
  failed(error: unknown): void;
  dismiss(id: number): void;
  getState(): readonly Toast[];
  subscribe(listener: () => void): () => void;
}

/** The toasts the page shows, kept outside React so the query cache can raise them. */
export function createToasts(): Toasts {
  let toasts: readonly Toast[] = [];
  let nextId = 1;
  const listeners = new Set<() => void>();

  function set(next: readonly Toast[]) {
    toasts = next;
    for (const listener of listeners) listener();
  }

  function dismiss(id: number) {
    if (toasts.some((toast) => toast.id === id)) set(toasts.filter((toast) => toast.id !== id));
  }

  return {
    failed(error) {
      if (error instanceof EntryError) return;
      console.warn('[change failed]', error);
      const toast: Toast = { id: nextId++, message: 'toast.changeFailed' };
      set([...toasts, toast]);
      setTimeout(() => dismiss(toast.id), SHOWN_FOR_MS);
    },
    dismiss,
    getState: () => toasts,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
