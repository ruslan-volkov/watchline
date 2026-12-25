import { screenEvent, screenNameFromPath } from './analytics';

describe('screenNameFromPath', () => {
  it('leaves static routes alone', () => {
    expect(screenNameFromPath('/')).toBe('/');
    expect(screenNameFromPath('/search')).toBe('/search');
    expect(screenNameFromPath('/edit-profile')).toBe('/edit-profile');
    expect(screenNameFromPath('/(tabs)/library')).toBe('/(tabs)/library');
  });

  it('collapses tmdb ids, so one screen stays one row in PostHog', () => {
    expect(screenNameFromPath('/media/550')).toBe('/media/[id]');
    expect(screenNameFromPath('/media/1399')).toBe(screenNameFromPath('/media/550'));
  });

  it('collapses entry and profile uuids', () => {
    expect(screenNameFromPath('/friend/3f1a7c9e-2b4d-4a6f-8c1e-9d0b7a5f3c21')).toBe('/friend/[id]');
  });

  it('keeps segments that merely contain digits', () => {
    expect(screenNameFromPath('/media/top-10')).toBe('/media/top-10');
  });
});

describe('screenEvent', () => {
  it('names the screen by its route template and sends neither the path nor a friend', () => {
    const event = screenEvent('/friend/3f1a7c9e-2b4d-4a6f-8c1e-9d0b7a5f3c21', {
      id: '3f1a7c9e-2b4d-4a6f-8c1e-9d0b7a5f3c21',
      name: 'alice',
    });
    expect(event).toEqual({ name: '/friend/[id]', props: {} });
  });

  it('keeps the tmdb id and media type of a Media', () => {
    expect(screenEvent('/media/550', { id: '550', type: 'movie' })).toEqual({
      name: '/media/[id]',
      props: { tmdb_id: 550, media_type: 'movie' },
    });
  });

  it('drops a parameter that is not on the allowlist', () => {
    expect(screenEvent('/media/1399', { id: '1399', type: 'tv', from: 'bob' })).toEqual({
      name: '/media/[id]',
      props: { tmdb_id: 1399, media_type: 'tv' },
    });
    expect(screenEvent('/search', { q: 'secret' })).toEqual({ name: '/search', props: {} });
  });

  it('drops a Media parameter that does not parse', () => {
    expect(screenEvent('/media/550', { id: '', type: 'person' })).toEqual({
      name: '/media/[id]',
      props: {},
    });
    expect(screenEvent('/media/550', { id: ['550', '551'], type: ['movie'] })).toEqual({
      name: '/media/[id]',
      props: {},
    });
  });
});
