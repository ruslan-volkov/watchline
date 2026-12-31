import { whereTo } from '@watchline/domain';

import { areaOf, confirmationUrl, redirectFor } from './guard';

describe('areaOf', () => {
  it('puts the sign-in page in the auth area', () => {
    expect(areaOf('/sign-in')).toBe('auth');
  });

  it('puts the sign-up page in the auth area', () => {
    expect(areaOf('/sign-up')).toBe('auth');
  });

  it('puts the page a confirmation link leads back to in the auth area', () => {
    expect(areaOf('/confirm')).toBe('auth');
  });

  it('puts the account-setup page in the onboarding area', () => {
    expect(areaOf('/account-setup')).toBe('onboarding');
  });

  it.each([
    '/',
    '/search',
    '/search/',
    '/media/tv/1399',
    '/library',
    '/friends',
    '/recommendations/',
  ])('opens %s to anyone, signed in or not', (path) => {
    expect(areaOf(path)).toBe('open');
  });

  it.each(['/sign-in-elsewhere', '/searching', '/media', '/no/such/page'])(
    'opens the unknown address %s as it opens Home, for its not-found page',
    (path) => {
      expect(areaOf(path)).toBe('open');
    },
  );

  it.each(['/privacy', '/privacy/'])('opens %s to everyone, whatever their session', (path) => {
    expect(areaOf(path)).toBe('public');
  });

  it('ignores a trailing slash', () => {
    expect(areaOf('/sign-in/')).toBe('auth');
  });
});

describe('confirmationUrl', () => {
  it('leads a confirmation link back to the confirm page of the origin it was asked from', () => {
    expect(confirmationUrl('https://watchline-app-staging.vercel.app')).toBe(
      'https://watchline-app-staging.vercel.app/confirm',
    );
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
  const session = { user: { id: 'u1' } };
  const guest = { user: { id: 'g1', is_anonymous: true } };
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

  it('lets someone signed out open a Media page', () => {
    const destination = whereTo({
      session: null,
      profile: null,
      profileError: null,
      initializing: false,
      area: areaOf('/media/movie/603'),
    });
    expect(destination).toBe('stay');
  });

  it('keeps a Guest on Media Search rather than sending them to account setup', () => {
    const destination = whereTo({
      session: guest,
      profile: { username: null },
      profileError: null,
      initializing: false,
      area: areaOf('/search'),
    });
    expect(destination).toBe('stay');
  });

  it('lets a Guest open the sign-up page, to keep their list', () => {
    expect(
      whereTo({
        session: { user: { id: 'guest', is_anonymous: true } },
        profile: null,
        profileError: null,
        initializing: false,
        area: areaOf('/sign-up'),
      }),
    ).toBe('stay');
  });

  describe.each(['/library', '/friends', '/recommendations', '/no-such-page'])(
    'on %s, as on Home',
    (path) => {
      const at = (input: Omit<Parameters<typeof whereTo>[0], 'area' | 'initializing'>) =>
        whereTo({ ...input, initializing: false, area: areaOf(path) });

      it('keeps someone with no session there, without making them a Guest', () => {
        expect(at({ session: null, profile: null, profileError: null })).toBe('stay');
      });

      it('keeps a Guest there', () => {
        expect(at({ session: guest, profile: { username: null }, profileError: null })).toBe(
          'stay',
        );
      });

      it('keeps a User with a Username there', () => {
        expect(at({ session, profile: onboarded, profileError: null })).toBe('stay');
      });

      it('sends a User without a Username to account setup', () => {
        const destination = at({ session, profile: { username: null }, profileError: null });
        expect(redirectFor(destination)).toBe('/account-setup');
      });
    },
  );

  it('sends a Guest who opens the account-setup page to the app', () => {
    const destination = whereTo({
      session: guest,
      profile: { username: null },
      profileError: null,
      initializing: false,
      area: areaOf('/account-setup'),
    });
    expect(redirectFor(destination)).toBe('/');
  });
});
