import { mustRereadCopy } from './syncMedia';

const synced = { mediaId: 'media-1', syncedAt: '2026-12-08T10:00:00Z', error: null };

describe('mustRereadCopy', () => {
  it('re-reads a copy sync-media just refreshed', () => {
    expect(mustRereadCopy(true, { ...synced, refreshed: true })).toBe(true);
  });

  it('re-reads when there was no copy, even if another device synced it first', () => {
    expect(mustRereadCopy(false, { ...synced, refreshed: false })).toBe(true);
  });

  it('keeps the stored copy when sync-media left it as it was', () => {
    expect(mustRereadCopy(true, { ...synced, refreshed: false })).toBe(false);
  });
});
