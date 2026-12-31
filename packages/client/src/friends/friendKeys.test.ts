import { QueryClient } from '@tanstack/react-query';

import { friendKeys } from '@watchline/client';

let qc: QueryClient;
beforeEach(() => {
  qc = new QueryClient();
});
afterEach(() => qc.clear());

describe('friendKeys', () => {
  it("lets one invalidation of the feature reach an open Friend's entries, Activity and the blocked Users", async () => {
    qc.setQueryData(friendKeys.entries('friend-1'), []);
    qc.setQueryData(friendKeys.activity(['friend-1']), []);
    qc.setQueryData(friendKeys.friendships(), []);
    qc.setQueryData(friendKeys.blocked(), []);

    await qc.invalidateQueries({ queryKey: friendKeys.all });

    expect(qc.getQueryState(friendKeys.activity(['friend-1']))?.isInvalidated).toBe(true);
    expect(qc.getQueryState(friendKeys.entries('friend-1'))?.isInvalidated).toBe(true);
    expect(qc.getQueryState(friendKeys.friendships())?.isInvalidated).toBe(true);
    expect(qc.getQueryState(friendKeys.blocked())?.isInvalidated).toBe(true);
  });

  it("keeps each Friend's entries apart", () => {
    qc.setQueryData(friendKeys.entries('friend-1'), ['one']);
    qc.setQueryData(friendKeys.entries('friend-2'), ['two']);

    expect(qc.getQueryData(friendKeys.entries('friend-1'))).toEqual(['one']);
  });
});
