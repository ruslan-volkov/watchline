import { EntryError, entryErrorMessage, toEntryError } from '@watchline/domain';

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

describe('entryErrorMessage', () => {
  it('names the refused Episode', () => {
    expect(
      entryErrorMessage(new EntryError('not_aired', [{ seasonNumber: 1, episodeNumber: 3 }])),
    ).toBe('S1E3 n’est pas encore diffusé.');
  });

  it('says a Series cannot be Completed while Episodes have not Aired', () => {
    expect(
      entryErrorMessage(new EntryError('not_all_aired', [{ seasonNumber: 2, episodeNumber: 1 }])),
    ).toBe('S2E1 n’est pas encore diffusé : la série ne peut pas encore être marquée vue.');
    expect(
      entryErrorMessage(
        new EntryError('not_all_aired', [
          { seasonNumber: 1, episodeNumber: 3 },
          { seasonNumber: 1, episodeNumber: 4 },
          { seasonNumber: 1, episodeNumber: 5 },
          { seasonNumber: 1, episodeNumber: 6 },
        ]),
      ),
    ).toBe(
      'S1E3, S1E4, S1E5 et 1 autre ne sont pas encore diffusés : la série ne peut pas encore être marquée vue.',
    );
    expect(entryErrorMessage(new EntryError('not_all_aired', []))).toBe(
      'Aucun épisode n’est encore diffusé : la série ne peut pas encore être marquée vue.',
    );
  });

  it('has a fallback for anything else', () => {
    expect(entryErrorMessage(new Error('Network request failed'))).toBe(
      'Impossible d’enregistrer pour le moment. Réessaie dans un instant.',
    );
  });
});
