import { isFresh } from './freshness';

describe('isFresh', () => {
  const now = new Date('2026-12-02T12:00:00Z');

  it.each([
    ['synced an hour ago', '2026-12-02T11:00:00Z', true],
    ['synced just under a day ago', '2026-12-01T12:00:01Z', true],
    ['synced exactly a day ago', '2026-12-01T12:00:00Z', false],
    ['synced two days ago', '2026-11-30T12:00:00Z', false],
    ['never synced', null, false],
  ])('a copy %s, with a 24-hour limit', (_case, syncedAt, fresh) => {
    expect(isFresh(syncedAt, 24, now)).toBe(fresh);
  });

  it('nothing is fresh with a 0-hour limit', () => {
    expect(isFresh('2026-12-02T12:00:00Z', 0, now)).toBe(false);
  });
});
