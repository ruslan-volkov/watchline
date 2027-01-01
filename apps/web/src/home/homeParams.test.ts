import { homeParams, homeSearch } from './homeParams';

describe('homeParams', () => {
  it('reads view=month as Home by month', () => {
    expect(homeParams({ view: 'month' })).toEqual({ view: 'month' });
  });

  it('reads no view as the list', () => {
    expect(homeParams({})).toEqual({});
  });

  it('falls back to the list for an unknown view', () => {
    expect(homeParams({ view: 'year' })).toEqual({});
    expect(homeParams({ view: 'list' })).toEqual({});
    expect(homeParams({ view: 'MONTH' })).toEqual({});
    expect(homeParams({ view: ['month'] })).toEqual({});
  });

  it('keeps the other words of the address out of Home’s', () => {
    expect(homeParams({ view: 'month', q: 'dune' })).toEqual({ view: 'month' });
  });
});

describe('homeSearch', () => {
  it('writes the month view in the address, and the list as no view', () => {
    expect(homeSearch('month')).toEqual({ view: 'month' });
    expect(homeSearch('list')).toEqual({});
  });
});
