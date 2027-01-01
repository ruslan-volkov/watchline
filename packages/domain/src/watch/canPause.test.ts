import { canPause, type WatchStatus } from '@watchline/domain';

describe('canPause', () => {
  it.each<[WatchStatus, boolean, boolean]>([
    ['watching', false, true],
    ['plan_to_watch', false, true],
    ['completed', false, false],
    ['dropped', false, false],
    ['completed', true, true],
  ])('a %s entry, paused %s, can be Paused or resumed: %s', (status, paused, expected) => {
    expect(canPause({ status, paused })).toBe(expected);
  });
});
