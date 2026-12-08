import { type Area, whereTo } from '@watchline/domain';

const session = { user: { id: 'u1' } };
const onboarded = { username: 'ruslan' };
const noUsername = { username: null };

describe('whereTo', () => {
  it('waits while the session and profile are still loading', () => {
    expect(whereTo({ session: null, profile: null, initializing: true, area: 'app' })).toBe('wait');
  });

  it('waits when there is a session but its profile has not arrived yet', () => {
    expect(whereTo({ session, profile: null, initializing: false, area: 'app' })).toBe('wait');
  });

  it.each(['root', 'app'] as Area[])('sends someone with no session from %s to sign-in', (area) => {
    expect(whereTo({ session: null, profile: null, initializing: false, area })).toBe('signIn');
  });

  it.each(['auth', 'onboarding'] as Area[])('lets someone with no session stay in %s', (area) => {
    expect(whereTo({ session: null, profile: null, initializing: false, area })).toBe('stay');
  });

  it.each(['root', 'auth', 'app'] as Area[])(
    'sends a profile without a Username from %s to onboarding',
    (area) => {
      expect(whereTo({ session, profile: noUsername, initializing: false, area })).toBe(
        'onboarding',
      );
    },
  );

  it('lets a profile without a Username stay on onboarding', () => {
    expect(whereTo({ session, profile: noUsername, initializing: false, area: 'onboarding' })).toBe(
      'stay',
    );
  });

  it.each(['root', 'auth', 'onboarding'] as Area[])(
    'sends a signed-in, onboarded User from %s to the app',
    (area) => {
      expect(whereTo({ session, profile: onboarded, initializing: false, area })).toBe('app');
    },
  );

  it('lets a signed-in, onboarded User stay where they are in the app', () => {
    expect(whereTo({ session, profile: onboarded, initializing: false, area: 'app' })).toBe('stay');
  });
});
