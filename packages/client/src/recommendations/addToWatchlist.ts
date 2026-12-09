/**
 * Add to Watchlist went half way: the Track landed, so the Watch Entry stays, but the
 * Recommendation couldn't be marked as added, so its sender isn't told yet. `cause` is why.
 */
export class AddedButNotMarked extends Error {
  readonly cause: unknown;

  constructor(cause: unknown) {
    super('Added to the Watchlist, but the Recommendation was not marked as added');
    this.name = 'AddedButNotMarked';
    this.cause = cause;
  }
}

/**
 * Add to Watchlist: a Track at Plan to Watch, then the Recommendation marked as added. A failed
 * Track rejects with its own error (an EntryError when the server refused it), and nothing is
 * marked. A failed mark rejects with AddedButNotMarked, so the caller can say the title was
 * added all the same.
 */
export async function addToWatchlist(steps: {
  track: () => Promise<unknown>;
  markAdded: () => Promise<void>;
}): Promise<void> {
  await steps.track();
  try {
    await steps.markAdded();
  } catch (e) {
    throw new AddedButNotMarked(e);
  }
}
