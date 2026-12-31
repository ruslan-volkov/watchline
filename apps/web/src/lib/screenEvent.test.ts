import { screenEvent } from './screenEvent';

describe('screenEvent', () => {
  it('names a Media page by its route template, with its tmdb_id and media_type', () => {
    expect(
      screenEvent({ template: '/media/$type/$tmdbId', params: { type: 'tv', tmdbId: '1399' } }),
    ).toEqual({ name: '/media/$type/$tmdbId', props: { tmdb_id: 1399, media_type: 'tv' } });
  });

  it('sends nothing of an address that names no Media', () => {
    expect(
      screenEvent({ template: '/media/$type/$tmdbId', params: { type: 'book', tmdbId: 'dune' } }),
    ).toEqual({ name: '/media/$type/$tmdbId', props: {} });
  });

  it('keeps no parameter of any other page, the address a visitor mistyped included', () => {
    expect(screenEvent({ template: '/library', params: {} })).toEqual({
      name: '/library',
      props: {},
    });
    expect(screenEvent({ template: '/$', params: { _splat: 'jane@example.com' } })).toEqual({
      name: '/$',
      props: {},
    });
  });
});
