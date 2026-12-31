let open = false;
const listeners = new Set<() => void>();

export const feedbackPanel = {
  isOpen: () => open,
  setOpen(next: boolean) {
    if (next === open) return;
    open = next;
    for (const listener of listeners) listener();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
