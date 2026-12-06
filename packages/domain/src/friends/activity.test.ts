import { friendShelves, latestActivity, type WatchStatus } from '@watchline/domain';

const row = (user_id: string, title: string, status: WatchStatus, last_activity_at: string) => ({
  user_id,
  title,
  status,
  last_activity_at,
});

describe('latestActivity', () => {
  it("picks the Friend's most recently watched Watching title", () => {
    const lines = latestActivity([
      row('ana', 'Dark', 'watching', '2026-03-01T10:00:00Z'),
      row('ana', 'Severance', 'watching', '2026-03-05T10:00:00Z'),
      row('ana', 'Lost', 'watching', '2026-03-03T10:00:00Z'),
    ]);

    expect(lines.get('ana')?.title).toBe('Severance');
  });

  it('ignores titles the Friend is not Watching, however recent', () => {
    const lines = latestActivity([
      row('ana', 'Dark', 'watching', '2026-03-01T10:00:00Z'),
      row('ana', 'Severance', 'completed', '2026-03-05T10:00:00Z'),
      row('ana', 'Lost', 'dropped', '2026-03-06T10:00:00Z'),
      row('ana', 'Fargo', 'plan_to_watch', '2026-03-07T10:00:00Z'),
    ]);

    expect(lines.get('ana')?.title).toBe('Dark');
  });

  it('gives each Friend one line, their own', () => {
    const lines = latestActivity([
      row('ana', 'Dark', 'watching', '2026-03-01T10:00:00Z'),
      row('ben', 'Severance', 'watching', '2026-03-05T10:00:00Z'),
      row('ana', 'Lost', 'watching', '2026-03-02T10:00:00Z'),
      row('ben', 'Fargo', 'watching', '2026-03-04T10:00:00Z'),
    ]);

    expect(lines.size).toBe(2);
    expect(lines.get('ana')?.title).toBe('Lost');
    expect(lines.get('ben')?.title).toBe('Severance');
  });

  it('has no line for a Friend who is Watching nothing', () => {
    const lines = latestActivity([row('ana', 'Severance', 'completed', '2026-03-05T10:00:00Z')]);

    expect(lines.has('ana')).toBe(false);
  });
});

describe('friendShelves', () => {
  const titled = (title: string, status: WatchStatus, last_activity_at: string) =>
    row('ana', title, status, last_activity_at);

  it('shows Watching titles and Completed ones, most recently watched first', () => {
    const shelves = friendShelves([
      titled('Dark', 'completed', '2026-03-01T10:00:00Z'),
      titled('Lost', 'watching', '2026-03-02T10:00:00Z'),
      titled('Fargo', 'completed', '2026-03-05T10:00:00Z'),
      titled('Severance', 'completed', '2026-03-03T10:00:00Z'),
    ]);

    expect(shelves.watching.map((r) => r.title)).toEqual(['Lost']);
    expect(shelves.completed.map((r) => r.title)).toEqual(['Fargo', 'Severance', 'Dark']);
    expect(shelves.empty).toBe(false);
  });

  it('leaves out Plan to Watch and Dropped titles, without calling the Friend empty', () => {
    const shelves = friendShelves([
      titled('Dark', 'plan_to_watch', '2026-03-01T10:00:00Z'),
      titled('Lost', 'dropped', '2026-03-02T10:00:00Z'),
    ]);

    expect(shelves.watching).toEqual([]);
    expect(shelves.completed).toEqual([]);
    expect(shelves.empty).toBe(false);
  });

  it('calls a Friend with no Activity at all empty', () => {
    expect(friendShelves([]).empty).toBe(true);
  });
});
