import type { CapDeps } from './cap';

export const uncapped: CapDeps = {
  requests: { count: async () => 1 },
  now: () => new Date(),
  log: () => {},
};
