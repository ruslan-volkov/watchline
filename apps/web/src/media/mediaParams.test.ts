import { mediaParams } from './mediaParams';

describe('mediaParams', () => {
  it('reads a Media from its details page’s address', () => {
    expect(mediaParams({ type: 'tv', tmdbId: '136315' })).toEqual({
      mediaType: 'tv',
      tmdbId: 136315,
    });
    expect(mediaParams({ type: 'movie', tmdbId: '438631' })).toEqual({
      mediaType: 'movie',
      tmdbId: 438631,
    });
  });

  it('reads an address that names no Media as none', () => {
    expect(mediaParams({ type: 'book', tmdbId: '1' })).toBeNull();
    expect(mediaParams({ type: 'tv', tmdbId: '' })).toBeNull();
    expect(mediaParams({ type: 'tv', tmdbId: '0' })).toBeNull();
    expect(mediaParams({ type: 'tv', tmdbId: '12abc' })).toBeNull();
    expect(mediaParams({ type: 'tv', tmdbId: '1.5' })).toBeNull();
  });
});
