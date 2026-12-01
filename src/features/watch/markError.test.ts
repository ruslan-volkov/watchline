import { MarkError, markErrorMessage, toMarkError } from './markError';

describe('toMarkError', () => {
  it('turns a refused Mark into a typed error listing the Episodes', () => {
    const error = toMarkError({
      message: 'not_aired',
      details:
        '[{"season_number": 1, "episode_number": 3}, {"season_number": 2, "episode_number": 1}]',
    });
    expect(error).toBeInstanceOf(MarkError);
    expect(error).toMatchObject({
      kind: 'not_aired',
      episodes: [
        { seasonNumber: 1, episodeNumber: 3 },
        { seasonNumber: 2, episodeNumber: 1 },
      ],
    });
  });

  it.each(['not_synced', 'not_in_catalogue', 'entry_not_found'] as const)('knows %s', (kind) => {
    expect(toMarkError({ message: kind, details: null })).toMatchObject({ kind, episodes: [] });
  });

  it('leaves any other error as it is', () => {
    const other = { message: 'JWT expired', details: null };
    expect(toMarkError(other)).toBe(other);
  });
});

describe('markErrorMessage', () => {
  it('names the refused Episode', () => {
    expect(
      markErrorMessage(new MarkError('not_aired', [{ seasonNumber: 1, episodeNumber: 3 }])),
    ).toBe('S1E3 n’est pas encore diffusé.');
  });

  it('has a fallback for anything else', () => {
    expect(markErrorMessage(new Error('Network request failed'))).toBe(
      'Impossible d’enregistrer pour le moment. Réessaie dans un instant.',
    );
  });
});
