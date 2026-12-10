import { whereTo } from '@watchline/domain';

import { areaOf, redirectFor } from './guard';

describe('areaOf', () => {
  it('puts the sign-in page in the auth area', () => {
    expect(areaOf('/sign-in')).toBe('auth');
  });

  it('puts the account-setup page in the onboarding area', () => {
    expect(areaOf('/account-setup')).toBe('onboarding');
  });

  it.each(['/', '/search', '/media/tv/1399', '/sign-in-elsewhere'])(
    'puts %s in the app',
    (path) => {
      expect(areaOf(path)).toBe('app');
    },
  );

  it('ignores a trailing slash', () => {
    expect(areaOf('/sign-in/')).toBe('auth');
  });
});

describe('redirectFor', () => {
  it('leaves the person where they are when they wait, stay or their profile failed', () => {
    expect(redirectFor('wait')).toBeNull();
    expect(redirectFor('error')).toBeNull();
    expect(redirectFor('stay')).toBeNull();
  });

  it('sends each destination to its page', () => {
    expect(redirectFor('signIn')).toBe('/sign-in');
    expect(redirectFor('onboarding')).toBe('/account-setup');
    expect(redirectFor('app')).toBe('/');
  });
});

describe('the web guard', () => {
  const session = {};
  const onboarded = { username: 'ada' };

  it('sends a profile without a Username to the account-setup page', () => {
    const destination = whereTo({
      session,
      profile: { username: null },
      profileError: null,
      initializing: false,
      area: areaOf('/'),
    });
    expect(redirectFor(destination)).toBe('/account-setup');
  });

  it('keeps a User whose profile failed to load off the account-setup page', () => {
    const destination = whereTo({
      session,
      profile: null,
      profileError: new Error('offline'),
      initializing: false,
      area: areaOf('/'),
    });
    expect(destination).toBe('error');
    expect(redirectFor(destination)).toBeNull();
  });

  it('sends a signed-in User away from the sign-in page to the app', () => {
    const destination = whereTo({
      session,
      profile: onboarded,
      profileError: null,
      initializing: false,
      area: areaOf('/sign-in'),
    });
    expect(redirectFor(destination)).toBe('/');
  });

  it('sends someone signed out from a Media page to sign-in', () => {
    const destination = whereTo({
      session: null,
      profile: null,
      profileError: null,
      initializing: false,
      area: areaOf('/media/movie/603'),
    });
    expect(redirectFor(destination)).toBe('/sign-in');
  });
});
