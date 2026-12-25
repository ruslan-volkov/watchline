const START_RETRIES_WITHIN_MS = 60_000;

export async function eraseQueued(userIds: string[], erase: (id: string) => Promise<void>) {
  const startedAt = Date.now();
  for (const userId of userIds) {
    if (Date.now() - startedAt >= START_RETRIES_WITHIN_MS) return;
    await erase(userId);
  }
}
