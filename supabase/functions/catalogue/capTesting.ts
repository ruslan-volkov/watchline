import { createLog } from '../_shared/log';
import type { CapDeps } from './cap';

export function recordedLog() {
  const lines: string[] = [];
  const write = (line: string) => {
    lines.push(line);
  };
  return { lines, log: createLog('catalogue', { info: write, warn: write, error: write }) };
}

export const uncapped: CapDeps = {
  requests: { count: async () => 1 },
  now: () => new Date(),
  log: recordedLog().log,
};
