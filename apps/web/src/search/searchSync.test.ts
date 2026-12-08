import { addressAfterTyping, fieldAfterAddress } from './searchSync';

describe('addressAfterTyping', () => {
  it('opens the results page when the User starts typing on another page', () => {
    expect(addressAfterTyping({ typed: 'dune', sent: '', onResultsPage: false })).toEqual({
      to: '/search',
      search: { q: 'dune' },
      replace: false,
    });
  });

  it('replaces the address while the User types on the results page, so Back leaves search', () => {
    expect(addressAfterTyping({ typed: 'dune 2', sent: 'dune', onResultsPage: true })).toEqual({
      to: '/search',
      search: { q: 'dune 2' },
      replace: true,
    });
  });

  it('shows Trending on the results page once the field is emptied', () => {
    expect(addressAfterTyping({ typed: '', sent: 'dune', onResultsPage: true })).toEqual({
      to: '/search',
      search: {},
      replace: true,
    });
  });

  it('leaves the address alone when the query is the one already sent', () => {
    expect(addressAfterTyping({ typed: 'dune ', sent: 'dune', onResultsPage: true })).toBeNull();
  });

  it('does not pull the User back to search from a page they opened from the results', () => {
    expect(addressAfterTyping({ typed: 'dune', sent: 'dune', onResultsPage: false })).toBeNull();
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
