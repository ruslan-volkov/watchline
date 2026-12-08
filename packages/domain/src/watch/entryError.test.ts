import { EntryError, entryErrorCode, toEntryError } from '@watchline/domain';

describe('toEntryError', () => {
  it('turns a refused Mark into a typed error listing the Episodes', () => {
    const error = toEntryError({
      message: 'not_aired',
      details:
        '[{"season_number": 1, "episode_number": 3}, {"season_number": 2, "episode_number": 1}]',
    });
    expect(error).toBeInstanceOf(EntryError);
    expect(error).toMatchObject({
      kind: 'not_aired',
      episodes: [
        { seasonNumber: 1, episodeNumber: 3 },
        { seasonNumber: 2, episodeNumber: 1 },
      ],
    });
  });

  it('turns a refused Completed into a typed error listing the Episodes not Aired', () => {
    expect(
      toEntryError({
        message: 'not_all_aired',
        details: '[{"season_number": 2, "episode_number": 1}]',
      }),
    ).toMatchObject({ kind: 'not_all_aired', episodes: [{ seasonNumber: 2, episodeNumber: 1 }] });
  });

  it.each(['not_synced', 'not_in_catalogue', 'entry_not_found'] as const)('knows %s', (kind) => {
    expect(toEntryError({ message: kind, details: null })).toMatchObject({ kind, episodes: [] });
  });

  it('leaves any other error as it is', () => {
    const other = { message: 'JWT expired', details: null };
    expect(toEntryError(other)).toBe(other);
  });
});

describe('entryErrorCode', () => {
  it('gives the refused Episodes and how many there are', () => {
    const episodes = [
      { seasonNumber: 1, episodeNumber: 3 },
      { seasonNumber: 1, episodeNumber: 4 },
    ];
    expect(entryErrorCode(new EntryError('not_aired', episodes))).toEqual({
      kind: 'not_aired',
      episodes,
      count: 2,
    });
    expect(entryErrorCode(new EntryError('not_all_aired', []))).toEqual({
      kind: 'not_all_aired',
      episodes: [],
      count: 0,
    });
  });

  it.each(['not_synced', 'not_in_catalogue', 'entry_not_found'] as const)(
    'gives %s as it is',
    (kind) => {
      expect(entryErrorCode(new EntryError(kind, []))).toEqual({ kind });
    },
  );

  it('has a fallback for anything else', () => {
    expect(entryErrorCode(new Error('Network request failed'))).toEqual({ kind: 'unknown' });
  });
});
