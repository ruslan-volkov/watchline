import {
  Constants,
  EntryError,
  type MediaDetails,
  releaseLine,
  seriesProgressLine,
} from '@watchline/domain';
import { en, fr } from '@watchline/i18n';

import {
  entryErrorMessage,
  progressCounts,
  progressText,
  releaseText,
  statusLabel,
  usernameErrorMessage,
} from '@/lib/i18n';

// The i18n package declares its own status keys because it imports nothing;
// this keeps them in step with the database's `watch_status` enum.
describe('the shared Status labels from @watchline/i18n', () => {
  const statuses = [...Constants.public.Enums.watch_status].sort();

  it.each([
    ['fr', fr],
    ['en', en],
  ])('has a label for every watch status in %s', (_language, messages) => {
    expect(Object.keys(messages.status).sort()).toEqual(statuses);
  });
});

// What the phone showed before its text moved into @watchline/i18n, word for word.
describe('the phone’s French, read through i18next', () => {
  it('labels each Status', () => {
    expect(Constants.public.Enums.watch_status.map(statusLabel)).toEqual([
      'À voir',
      'En cours',
      'Vu',
      'Abandonné',
    ]);
  });

  it('states the release line', () => {
    const now = new Date(2026, 2, 15, 12);
    const movie: MediaDetails = {
      tmdbId: 1,
      mediaType: 'movie',
      title: 'Film',
      posterPath: null,
      releaseDate: '2025-07-09',
    };
    const line = releaseLine(movie, now);
    expect(line && releaseText(line)).toBe('Sorti le 9 juillet 2025');

    const series: MediaDetails = {
      ...movie,
      mediaType: 'tv',
      releaseDate: null,
      status: 'Returning Series',
      lastEpisodeToAir: { seasonNumber: 1, episodeNumber: 8, title: 'É8', airDate: '2026-01-10' },
      nextEpisodeToAir: { seasonNumber: 2, episodeNumber: 1, title: 'É1', airDate: '2026-04-01' },
    };
    const returning = releaseLine(series, now);
    expect(returning && releaseText(returning)).toBe('Reprise le 1er avril 2026 · saison 2');
  });

  it('states Series Progress', () => {
    const next = seriesProgressLine({
      nextEpisode: { seasonNumber: 2, episodeNumber: 3, title: 'É3', airDate: null },
      watched: 4,
      total: 10,
    });
    expect([progressText(next), progressCounts(next)]).toEqual(['Prochain : S2E3', '4/10']);
    expect(progressText(seriesProgressLine({ nextEpisode: null, watched: 10, total: 10 }))).toBe(
      'À jour',
    );
  });

  it('explains a refused change', () => {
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
    expect(entryErrorMessage(new EntryError('entry_not_found', []))).toBe(
      'Ce titre n’est plus dans ton suivi.',
    );
    expect(entryErrorMessage(new Error('Network request failed'))).toBe(
      'Impossible d’enregistrer pour le moment. Réessaie dans un instant.',
    );
  });

  it('says a Username another User holds is taken, and nothing for other failures', () => {
    const conflict = {
      message: 'duplicate key value violates unique constraint "profiles_username_lower_key"',
      code: '23505',
    };

    expect(usernameErrorMessage(conflict)).toBe('Ce pseudo est déjà pris');
    expect(usernameErrorMessage(new Error('Network request failed'))).toBeUndefined();
  });
});
