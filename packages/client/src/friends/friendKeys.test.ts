import { QueryClient } from '@tanstack/react-query';

import { friendKeys } from './friendKeys';

let qc: QueryClient;
beforeEach(() => {
  qc = new QueryClient();
});
// Drops the cached queries and their garbage-collection timers, which would
// otherwise keep Jest running.
afterEach(() => qc.clear());

describe('friendKeys', () => {
  it("lets one invalidation of the feature reach an open Friend's Activity", async () => {
    qc.setQueryData(friendKeys.activityOf('friend-1'), []);
    qc.setQueryData(friendKeys.friendships(), []);

    await qc.invalidateQueries({ queryKey: friendKeys.all });

    expect(qc.getQueryState(friendKeys.activityOf('friend-1'))?.isInvalidated).toBe(true);
    expect(qc.getQueryState(friendKeys.friendships())?.isInvalidated).toBe(true);
  });

  it("keeps each Friend's Activity apart", () => {
    qc.setQueryData(friendKeys.activityOf('friend-1'), ['one']);
    qc.setQueryData(friendKeys.activityOf('friend-2'), ['two']);

    expect(qc.getQueryData(friendKeys.activityOf('friend-1'))).toEqual(['one']);
  });
});
