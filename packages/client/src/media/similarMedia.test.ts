import { QueryClient } from '@tanstack/react-query';
import type { MediaSummary } from '@watchline/domain';

import type { MediaProvider } from '../catalogue/mediaProvider';
import { createMockMediaProvider } from '../catalogue/mock';
import { similarMediaQuery } from './similarMedia';

const severance: MediaSummary = {
  tmdbId: 95396,
  mediaType: 'tv',
  title: 'Severance',
  posterPath: null,
  releaseDate: '2022-02-18',
};

const catalogueAnswering = (similar: MediaProvider['similar']): MediaProvider => ({
  ...createMockMediaProvider({ language: 'fr' }),
  similar,
});

const retryOff = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });

describe('similarMediaQuery, behind useSimilarMedia', () => {
  it('reads the Similar Media of the Media from the Catalogue it is given', async () => {
    const asked: unknown[] = [];
    const catalogue = catalogueAnswering(async (tmdbId, mediaType) => {
      asked.push([tmdbId, mediaType]);
      return [severance];
    });

    const similar = await retryOff().fetchQuery(
      similarMediaQuery(catalogue, { mediaType: 'tv', tmdbId: 1396 }),
    );

    expect(similar).toEqual([severance]);
    expect(asked).toEqual([[1396, 'tv']]);
  });

  it('gives an empty list when the Catalogue has none', async () => {
    const similar = await retryOff().fetchQuery(
      similarMediaQuery(
        catalogueAnswering(async () => []),
        { mediaType: 'movie', tmdbId: 1 },
      ),
    );

    expect(similar).toEqual([]);
  });

  it('fails when the Catalogue cannot answer, so the page can show nothing', async () => {
    const failing = catalogueAnswering(async () => Promise.reject(new Error('502')));

    await expect(
      retryOff().fetchQuery(similarMediaQuery(failing, { mediaType: 'movie', tmdbId: 1 })),
    ).rejects.toThrow('502');
  });

  it('keeps each Media’s list apart', async () => {
    const qc = retryOff();
    const catalogue = catalogueAnswering(async (tmdbId) => [{ ...severance, tmdbId: tmdbId + 1 }]);

    await qc.fetchQuery(similarMediaQuery(catalogue, { mediaType: 'tv', tmdbId: 10 }));
    const other = await qc.fetchQuery(
      similarMediaQuery(catalogue, { mediaType: 'tv', tmdbId: 20 }),
    );

    expect(other.map((m) => m.tmdbId)).toEqual([21]);
  });
});
