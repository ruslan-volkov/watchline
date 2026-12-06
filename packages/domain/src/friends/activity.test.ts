import { type ActivityEntry, latestActivity } from './activity';

const entry = (
  id: string,
  user_id: string,
  status: ActivityEntry['status'],
  last_activity_at: string,
): ActivityEntry => ({
  id,
  user_id,
  status,
  rating: null,
  last_activity_at,
  media: { tmdb_id: Number(id.replace(/\D/g, '')), media_type: 'tv', title: id, poster_path: null },
});

describe('latestActivity', () => {
  it("picks each Friend's most recently watched Watching title", () => {
    const rows = [
      entry('Dark1', 'ana', 'watching', '2026-01-01T10:00:00Z'),
      entry('Severance2', 'ana', 'watching', '2026-03-01T10:00:00Z'),
      entry('Lost3', 'ana', 'watching', '2026-02-01T10:00:00Z'),
    ];

    expect(latestActivity(rows).map((a) => a.media.title)).toEqual(['Severance2']);
  });

  it('ignores entries that are not Watching', () => {
    const rows = [
      entry('Dark1', 'ana', 'watching', '2026-01-01T10:00:00Z'),
      entry('Lost2', 'ana', 'completed', '2026-05-01T10:00:00Z'),
      entry('Fargo3', 'ana', 'plan_to_watch', '2026-06-01T10:00:00Z'),
      entry('Ozark4', 'bob', 'completed', '2026-06-01T10:00:00Z'),
    ];

    expect(latestActivity(rows).map((a) => a.media.title)).toEqual(['Dark1']);
  });

  it('gives one line per Friend', () => {
    const rows = [
      entry('Dark1', 'ana', 'watching', '2026-01-01T10:00:00Z'),
      entry('Lost2', 'bob', 'watching', '2026-02-01T10:00:00Z'),
      entry('Fargo3', 'ana', 'watching', '2026-03-01T10:00:00Z'),
      entry('Ozark4', 'bob', 'watching', '2026-01-15T10:00:00Z'),
    ];

    expect(
      latestActivity(rows)
        .map((a) => `${a.user_id}:${a.media.title}`)
        .sort(),
    ).toEqual(['ana:Fargo3', 'bob:Lost2']);
  });

  it('gives nothing for no rows', () => {
    expect(latestActivity([])).toEqual([]);
  });
});
