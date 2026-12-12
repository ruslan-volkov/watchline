export class AddedButNotMarked extends Error {
  readonly cause: unknown;

  constructor(cause: unknown) {
    super('Added to the Watchlist, but the Recommendation was not marked as added');
    this.name = 'AddedButNotMarked';
    this.cause = cause;
  }
}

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
