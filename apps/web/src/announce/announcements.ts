export interface Announcement {
  id: number;
  text: string;
}

let latest: Announcement | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

export function announce(text: string) {
  latest = { id: nextId++, text };
  for (const listener of listeners) listener();
}

export const announcements = {
  getState: () => latest,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
