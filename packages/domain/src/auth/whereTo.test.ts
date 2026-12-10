import { type Area, whereTo } from '@watchline/domain';

const session = { user: { id: 'u1' } };
const onboarded = { username: 'ruslan' };
const noUsername = { username: null };
const offline = new Error('offline');

/** The guard's answer for a settled read with nothing failed, unless `input` says otherwise. */
function guard(input: Partial<Parameters<typeof whereTo>[0]> & { area: Area }) {
  return whereTo({
    session: null,
    profile: null,
    profileError: null,
    initializing: false,
    ...input,
  });
}

describe('whereTo', () => {
  it('waits while the session and profile are still loading', () => {
    expect(guard({ initializing: true, area: 'app' })).toBe('wait');
  });

  it('waits when there is a session but its profile has not arrived yet', () => {
    expect(guard({ session, area: 'app' })).toBe('wait');
  });

  it.each(['root', 'auth', 'onboarding', 'app'] as Area[])(
    'tells a signed-in User in %s that their profile could not be read',
    (area) => {
      expect(guard({ session, profileError: offline, area })).toBe('error');
    },
  );

  it('waits, rather than failing, until the first profile read has settled', () => {
    expect(guard({ session, profileError: offline, initializing: true, area: 'app' })).toBe('wait');
  });

  it('sends someone with no session to sign-in even if a profile read failed', () => {
    expect(guard({ profileError: offline, area: 'app' })).toBe('signIn');
  });

  it.each(['root', 'app'] as Area[])('sends someone with no session from %s to sign-in', (area) => {
    expect(guard({ area })).toBe('signIn');
  });

  it.each(['auth', 'onboarding'] as Area[])('lets someone with no session stay in %s', (area) => {
    expect(guard({ area })).toBe('stay');
  });

  it.each(['root', 'auth', 'app'] as Area[])(
    'sends a profile without a Username from %s to onboarding',
    (area) => {
      expect(guard({ session, profile: noUsername, area })).toBe('onboarding');
    },
  );

  it('lets a profile without a Username stay on onboarding', () => {
    expect(guard({ session, profile: noUsername, area: 'onboarding' })).toBe('stay');
  });

  it.each(['root', 'auth', 'onboarding'] as Area[])(
    'sends a signed-in, onboarded User from %s to the app',
    (area) => {
      expect(guard({ session, profile: onboarded, area })).toBe('app');
    },
  );

  it('lets a signed-in, onboarded User stay where they are in the app', () => {
    expect(guard({ session, profile: onboarded, area: 'app' })).toBe('stay');
  });
});
