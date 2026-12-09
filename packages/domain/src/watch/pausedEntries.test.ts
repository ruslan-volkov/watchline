import { type EntryWithMedia, pausedEntries, type WatchStatus } from '@watchline/domain';

const entry = (id: string, status: WatchStatus, paused: boolean) =>
  ({ id, status, paused }) as EntryWithMedia;

describe('pausedEntries', () => {
  it('lists the Paused entries, leaving out the active ones and a Paused Dropped one', () => {
    const entries = [
      entry('planned', 'plan_to_watch', true),
      entry('watching', 'watching', true),
      entry('active', 'watching', false),
      entry('dropped', 'dropped', true),
    ];
    expect(pausedEntries(entries).map((e) => e.id)).toEqual(['planned', 'watching']);
  });
});
