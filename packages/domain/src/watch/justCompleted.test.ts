import type { WatchStatus } from '@/media/types';
import { justCompleted } from './justCompleted';

const change = (previousStatus: WatchStatus | null, status: WatchStatus) => ({
  previousStatus,
  entry: { status },
});

describe('justCompleted', () => {
  it.each([
    [null, 'completed', true],
    ['plan_to_watch', 'completed', true],
    ['watching', 'completed', true],
    ['completed', 'completed', false],
    ['watching', 'watching', false],
    [null, 'watching', false],
    ['completed', 'watching', false],
  ] as const)('%s → %s: %s', (before, after, expected) => {
    expect(justCompleted(change(before, after))).toBe(expected);
  });
});
