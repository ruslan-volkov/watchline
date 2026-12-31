import { EntryError, type EntryErrorCode, entryErrorCode, type MarkRef } from '@watchline/domain';

export type ToastMessage =
  | 'toast.changeFailed'
  | 'toast.removed'
  | 'toast.undoFailed'
  | 'toast.cascaded'
  | 'toast.markedEpisode'
  | 'toast.markedMovie'
  | `shared:entryError.${EntryErrorCode['kind']}`
  | 'shared:feedback.thanks';

export interface Toast {
  id: number;
  message: ToastMessage;
  values?: Record<string, unknown>;
  action?: 'toast.undo';
}

export interface MarkedTitle {
  title: string;
  episode?: MarkRef;
}

export type ToastHold = 'hover' | 'focus';

interface Timer {
  left: number;
  startedAt: number;
  handle: ReturnType<typeof setTimeout> | null;
  holds: Set<ToastHold>;
}

const SHOWN_FOR_MS = 5_000;

export interface Toasts {
  failed(error: unknown): void;
  removed(undo: () => void, closed: () => void): () => void;
  cascaded(count: number, undo: () => void): void;
  marked(what: MarkedTitle, undo: () => void): void;
  refused(error: EntryError): void;
  hold(id: number, why: ToastHold): void;
  release(id: number, why: ToastHold): void;
  undoFailed(error: unknown): void;
  feedbackSent(): void;
  act(id: number): void;
  dismiss(id: number): void;
  getState(): readonly Toast[];
  subscribe(listener: () => void): () => void;
}

export function createToasts(now: () => number = () => Date.now()): Toasts {
  let toasts: readonly Toast[] = [];
  let nextId = 1;
  const actions = new Map<number, () => void>();
  const closeHandlers = new Map<number, () => void>();
  const timers = new Map<number, Timer>();
  const listeners = new Set<() => void>();

  function set(next: readonly Toast[]) {
    toasts = next;
    for (const listener of listeners) listener();
  }

  function run(id: number, timer: Timer) {
    timer.startedAt = now();
    timer.handle = setTimeout(() => dismiss(id), timer.left);
  }

  function dismiss(id: number) {
    actions.delete(id);
    const timer = timers.get(id);
    if (timer?.handle) clearTimeout(timer.handle);
    timers.delete(id);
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
    if (!holdsARemove) {
      const timer: Timer = { left: SHOWN_FOR_MS, startedAt: 0, handle: null, holds: new Set() };
      timers.set(toast.id, timer);
      run(toast.id, timer);
    }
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
    marked({ title, episode }, undo) {
      closeEvery('toast.markedEpisode');
      closeEvery('toast.markedMovie');
      if (episode) {
        const values = { title, season: episode.seasonNumber, episode: episode.episodeNumber };
        show('toast.markedEpisode', undo, values);
      } else show('toast.markedMovie', undo, { title });
    },
    refused(error) {
      const code = entryErrorCode(error);
      show(`shared:entryError.${code.kind}`, undefined, { ...code });
    },
    hold(id, why) {
      const timer = timers.get(id);
      if (!timer) return;
      if (timer.holds.size === 0 && timer.handle) {
        clearTimeout(timer.handle);
        timer.handle = null;
        timer.left -= now() - timer.startedAt;
      }
      timer.holds.add(why);
    },
    release(id, why) {
      const timer = timers.get(id);
      if (!timer?.holds.delete(why) || timer.holds.size > 0) return;
      run(id, timer);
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
