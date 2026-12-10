import { QueryClient } from '@tanstack/react-query';
import type { MediaDetails } from '@watchline/domain';

import type { MediaProvider } from '../catalogue/mediaProvider';
import { createMockMediaProvider } from '../catalogue/mock';
import { mediaKeys } from './mediaKeys';
import { mediaDetailsQuery } from './mediaDetails';

const severance: MediaDetails = {
  tmdbId: 95396,
  mediaType: 'tv',
  title: 'Severance',
  posterPath: null,
  releaseDate: '2022-02-18',
  overview: '',
};

/** The offline Catalogue, except for the one Media it is asked to answer differently. */
const catalogueWith = (details: MediaDetails): MediaProvider => ({
  ...createMockMediaProvider(),
  getDetails: async (tmdbId, mediaType) =>
    tmdbId === details.tmdbId && mediaType === details.mediaType ? details : null,
});

describe('mediaDetailsQuery, behind useMediaDetails', () => {
  it('reads the Media from the Catalogue it is given', async () => {
    const qc = new QueryClient();
    const details = await qc.fetchQuery(
      mediaDetailsQuery(catalogueWith(severance), { mediaType: 'tv', tmdbId: 95396 }),
    );
    expect(details).toEqual(severance);
  });

  it('keeps them under the Media details key', async () => {
    const qc = new QueryClient();
    await qc.fetchQuery(
      mediaDetailsQuery(catalogueWith(severance), { mediaType: 'tv', tmdbId: 95396 }),
    );
    expect(qc.getQueryData(mediaKeys.detail('tv', 95396))).toEqual(severance);
  });

  it('gives null for a Media the Catalogue does not have', async () => {
    const qc = new QueryClient();
    const details = await qc.fetchQuery(
      mediaDetailsQuery(catalogueWith(severance), { mediaType: 'movie', tmdbId: 95396 }),
    );
    expect(details).toBeNull();
  });
});
