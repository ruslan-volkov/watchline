import { readSearch, searchHref, searchParams, writeSearch } from './searchParams';

describe('searchParams', () => {
  it('reads the words searched for from the address', () => {
    expect(searchParams({ q: 'dune' })).toEqual({ q: 'dune' });
  });

  it('reads a missing or blank query as no search, which shows Trending', () => {
    expect(searchParams({})).toEqual({});
    expect(searchParams({ q: '   ' })).toEqual({});
  });

  it('ignores a query that is not text', () => {
    expect(searchParams({ q: 42 })).toEqual({});
    expect(searchParams({ q: ['a', 'b'] })).toEqual({});
  });
});

describe('searchHref', () => {
  it('gives the results page of a query, trimmed', () => {
    expect(searchHref(' the bear ')).toEqual({ to: '/search', search: { q: 'the bear' } });
  });

  it('gives the bare results page, Trending, for an empty field', () => {
    expect(searchHref('  ')).toEqual({ to: '/search', search: {} });
  });
});

describe('the address’s query string', () => {
  it('reads every value as the text typed, even one that looks like a number', () => {
    expect(readSearch('?q=1917')).toEqual({ q: '1917' });
    expect(readSearch('?q=null')).toEqual({ q: 'null' });
    expect(readSearch('?q=the%20bear')).toEqual({ q: 'the bear' });
  });

  it('writes the query back as text, and nothing for no search', () => {
    expect(writeSearch({ q: 'the bear' })).toBe('?q=the+bear');
    expect(writeSearch({ q: '1917' })).toBe('?q=1917');
    expect(writeSearch({})).toBe('');
  });

  it('gives back what it wrote', () => {
    expect(readSearch(writeSearch({ q: 'Amélie & co' }))).toEqual({ q: 'Amélie & co' });
  });
});
