import { type ConsentStore, createAnalytics } from './analytics';
import { fakeClient, memoryConsent } from './analyticsFakes';

const unreadable: ConsentStore = {
  read: () => {
    throw new Error('localStorage is blocked');
  },
  write: () => {
    throw new Error('localStorage is blocked');
  },
};

const user = { user: { id: 'user-1', is_anonymous: false } };

function setup(consent: ConsentStore, reportsErrors = false) {
  const fake = fakeClient();
  const analytics = createAnalytics({
    start: () => fake.client,
    consent,
    appEnv: 'staging',
    reportsErrors,
  });
  return { ...fake, analytics };
}

describe('asking before counting', () => {
  it('asks a visitor who never answered, and counts nothing until they do', () => {
    const { analytics, sent, calls } = setup(memoryConsent());

    analytics.setSession(user, 'ada');
    analytics.track('signed_up', { method: 'email' });

    expect(analytics.answered()).toBe(false);
    expect(analytics.enabled()).toBe(false);
    expect(sent).toEqual([]);
    expect(calls.filter(([call]) => call === 'identify')).toEqual([]);
  });

  it('counts a visitor once they accept, and remembers it', () => {
    const consent = memoryConsent();
    const { analytics, sent } = setup(consent);

    analytics.setEnabled(true);
    analytics.track('signed_up', { method: 'email' });

    expect(analytics.answered()).toBe(true);
    expect(analytics.enabled()).toBe(true);
    expect(sent).toEqual([{ event: 'signed_up', props: { method: 'email' } }]);
    expect(consent.value).toBe('on');
  });

  it('does not ask again where the answer was yes', () => {
    const { analytics } = setup(memoryConsent('on'));

    expect(analytics.answered()).toBe(true);
    expect(analytics.enabled()).toBe(true);
  });

  it('remembers a refusal without recording it, and stops asking', () => {
    const consent = memoryConsent();
    const { analytics, sent } = setup(consent);
    const listener = jest.fn();
    analytics.subscribe(listener);

    analytics.setEnabled(false);
    analytics.track('signed_in', { method: 'email' });

    expect(sent).toEqual([]);
    expect(consent.value).toBe('off');
    expect(analytics.answered()).toBe(true);
    expect(analytics.enabled()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('counts nothing, and keeps asking, where the stored answer cannot be read', () => {
    const { analytics, sent } = setup(unreadable);

    analytics.track('signed_out');

    expect(analytics.answered()).toBe(false);
    expect(analytics.enabled()).toBe(false);
    expect(sent).toEqual([]);
  });

  it('keeps an answer for this visit when the browser will not store it', () => {
    const { analytics } = setup(unreadable);

    analytics.setEnabled(false);

    expect(analytics.answered()).toBe(true);
  });

  it('counts nothing for an answer it does not know', () => {
    const { analytics } = setup(memoryConsent('yes'));

    expect(analytics.answered()).toBe(false);
    expect(analytics.enabled()).toBe(false);
  });

  it('keeps off, without asking, a visitor who turned it off before', () => {
    const { analytics, sent } = setup(memoryConsent('off'));

    analytics.track('signed_in', { method: 'email' });

    expect(analytics.answered()).toBe(true);
    expect(analytics.enabled()).toBe(false);
    expect(sent).toEqual([]);
  });

  it('still reports errors before an answer, naming nobody', () => {
    const { analytics, reported } = setup(memoryConsent(), true);
    analytics.setSession(user, 'ada');

    analytics.reportError(new Error('boom'));

    expect(reported).toHaveLength(1);
    expect(analytics.errorIdentity()).toEqual({
      kind: 'user',
      userId: 'user-1',
      sharesUsage: false,
    });
  });
});
