import { libraryChoice, libraryParams, librarySearch } from './libraryParams';

describe('libraryParams', () => {
  it('reads every view, filter, sort and layout', () => {
    expect(libraryParams({ view: 'paused', type: 'tv', sort: 'rating', as: 'rows' })).toEqual({
      view: 'paused',
      type: 'tv',
      sort: 'rating',
      as: 'rows',
    });
    for (const view of ['plan', 'completed', 'dropped', 'everything']) {
      expect(libraryParams({ view })).toEqual({ view });
    }
    for (const sort of ['title', 'year', 'status']) {
      expect(libraryParams({ sort })).toEqual({ sort });
    }
    expect(libraryParams({ type: 'movie' })).toEqual({ type: 'movie' });
  });

  it('reads an empty address as the defaults', () => {
    expect(libraryParams({})).toEqual({});
    expect(libraryChoice({})).toEqual({
      view: 'watching',
      filter: 'all',
      sort: 'changed',
      layout: 'posters',
    });
  });

  it('falls back to the default for an unknown value', () => {
    expect(libraryParams({ view: 'lists', type: 'anime', sort: 'progress', as: 'table' })).toEqual(
      {},
    );
    expect(libraryParams({ view: 'PAUSED', type: ['tv'], sort: 3, as: null })).toEqual({});
    expect(libraryParams({ view: 'paused', sort: 'progress' })).toEqual({ view: 'paused' });
  });

  it('leaves the defaults out of the address when they are written', () => {
    expect(
      libraryParams({ view: 'watching', type: 'all', sort: 'changed', as: 'posters' }),
    ).toEqual({});
  });

  it('keeps the other words of the address out of the Library’s', () => {
    expect(libraryParams({ q: 'dune', view: 'completed' })).toEqual({ view: 'completed' });
  });
});

describe('librarySearch', () => {
  const choice = libraryChoice({ view: 'dropped', type: 'movie', sort: 'year', as: 'rows' });

  it('writes a choice back, defaults left out', () => {
    expect(librarySearch(choice)).toEqual({
      view: 'dropped',
      type: 'movie',
      sort: 'year',
      as: 'rows',
    });
    expect(librarySearch(libraryChoice({}))).toEqual({});
  });

  it('round-trips through the address', () => {
    expect(libraryChoice(librarySearch(choice))).toEqual(choice);
  });
});
