import { fieldAfterAddress, moveAfterTyping } from './searchSync';

describe('moveAfterTyping', () => {
  it('opens the results page when the User starts typing on another page', () => {
    expect(moveAfterTyping({ typed: 'dune', sent: '', onResultsPage: false })).toEqual({
      kind: 'search',
      query: 'dune',
      replace: false,
    });
  });

  it('replaces the address while the User types on the results page, so Back leaves search', () => {
    expect(moveAfterTyping({ typed: 'dune 2', sent: 'dune', onResultsPage: true })).toEqual({
      kind: 'search',
      query: 'dune 2',
      replace: true,
    });
  });

  it('keeps Trending behind a search that starts there', () => {
    expect(moveAfterTyping({ typed: 'dune', sent: '', onResultsPage: true })).toEqual({
      kind: 'search',
      query: 'dune',
      replace: false,
    });
  });

  it('leaves the results once the field is emptied', () => {
    expect(moveAfterTyping({ typed: ' ', sent: 'dune', onResultsPage: true })).toEqual({
      kind: 'leave',
    });
  });

  it('stays on a page opened from the results when the field is emptied there', () => {
    expect(moveAfterTyping({ typed: '', sent: 'dune', onResultsPage: false })).toEqual({
      kind: 'forget',
    });
  });

  it('does nothing when the query is the one already sent', () => {
    expect(moveAfterTyping({ typed: 'dune ', sent: 'dune', onResultsPage: true })).toBeNull();
    expect(moveAfterTyping({ typed: 'dune', sent: 'dune', onResultsPage: false })).toBeNull();
  });
});

describe('fieldAfterAddress', () => {
  it('fills the field from the address when Back or a reload lands on results', () => {
    expect(fieldAfterAddress({ address: { q: 'dune' }, sent: '' })).toBe('dune');
    expect(fieldAfterAddress({ address: {}, sent: 'dune' })).toBe('');
  });

  it('keeps what the User is typing when the address is the one the field just sent', () => {
    expect(fieldAfterAddress({ address: { q: 'dune' }, sent: 'dune' })).toBeNull();
  });
});
