/** @jest-environment jsdom */
import type { PostHog } from 'posthog-js';

import { type AnalyticsClient, createAnalytics } from './analytics';
import { memoryConsent } from './analyticsFakes';
import { postHogClient } from './posthogClient';
import { postHogConfig } from './posthogConfig';

const USER_ID = '3f1a7c9e-2b4d-4a6f-8c1e-9d0b7a5f3c21';
const identity = { $set_once: { first_seen_at: '2026-12-25T10:00:00.000Z' } };

let status = 200;
const fetch = jest.fn(async (_url: string, _init?: RequestInit) => ({
  status,
  headers: { get: () => null },
  text: async () => '{}',
}));

function launch(analyticsOn = () => true): AnalyticsClient {
  const config = postHogConfig({
    DEV: false,
    VITE_POSTHOG_KEY: 'phc_test',
    VITE_APP_ENV: 'staging',
  });
  if (!config) throw new Error('PostHog is not configured');
  const options = { ...config.options, disable_compression: true };
  let sdk: PostHog | undefined;
  jest.isolateModules(() => {
    sdk = jest.requireActual<{ posthog: PostHog }>('posthog-js').posthog;
  });
  return postHogClient(
    sdk as PostHog,
    { ...config, options },
    {
      analyticsOn,
      errorReportContext: () => ({
        release: 'abc123',
        appEnv: 'staging',
        route: null,
        identity: { kind: 'signed_out' },
        anonymousId: 'anonymous-1',
      }),
    },
  );
}

const sent = () => fetch.mock.calls.map(([, init]) => String(init?.body)).join('\n');
const identifyEventHasLeft = async () => {
  await jest.advanceTimersByTimeAsync(0);
  fetch.mockClear();
};
const everyRetryDue = () => jest.advanceTimersByTimeAsync(60 * 60 * 1000);

beforeEach(() => {
  jest.useFakeTimers();
  window.onerror = null;
  localStorage.clear();
  for (const cookie of document.cookie.split('; ')) {
    // biome-ignore lint/suspicious/noDocumentCookie: jsdom has no Cookie Store API.
    document.cookie = `${cookie.split('=')[0]}=; path=/; max-age=0`;
  }
  sessionStorage.clear();
  fetch.mockClear();
  status = 200;
  Object.assign(window, { fetch });
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});

describe('usage events posthog-js has not sent yet', () => {
  it('are sent when nothing drops them', async () => {
    const client = launch();
    client.identify(USER_ID, identity);
    client.capture('signed_out');

    await everyRetryDue();

    expect(sent()).toContain('signed_out');
    expect(sent()).toContain(USER_ID);
  });

  it('never leave once dropped, while later ones still do, with app_env and without the User', async () => {
    const client = launch();
    client.identify(USER_ID, identity);
    client.capture('queued_before_deletion');
    await identifyEventHasLeft();

    client.dropQueue();
    client.capture('sent_after_deletion');
    await everyRetryDue();
    window.dispatchEvent(new Event('pagehide'));

    expect(sent()).toContain('sent_after_deletion');
    expect(sent()).toContain('"app_env":"staging"');
    expect(sent()).not.toContain('queued_before_deletion');
    expect(sent()).not.toContain(USER_ID);
  });

  it('are not retried once dropped, when PostHog had failed to take them', async () => {
    const client = launch();
    status = 503;
    client.identify(USER_ID, identity);
    client.capture('failed_before_deletion');
    await jest.advanceTimersByTimeAsync(3500);
    expect(sent()).toContain('failed_before_deletion');
    fetch.mockClear();
    status = 200;

    client.dropQueue();
    await everyRetryDue();
    window.dispatchEvent(new Event('pagehide'));

    expect(sent()).not.toContain('failed_before_deletion');
    expect(sent()).not.toContain(USER_ID);
  });

  it('can be dropped again for a second account deleted on the same page', async () => {
    const client = launch();
    client.dropQueue();
    client.identify(USER_ID, identity);
    client.capture('queued_before_second_deletion');
    await identifyEventHasLeft();

    client.dropQueue();
    client.capture('sent_after_second_deletion');
    await everyRetryDue();

    expect(sent()).toContain('sent_after_second_deletion');
    expect(sent()).not.toContain('queued_before_second_deletion');
    expect(sent()).not.toContain(USER_ID);
  });

  it('leave uncaught errors reported once after a drop, not by both clients', async () => {
    const warned = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const client = launch();
    client.dropQueue();

    window.onerror?.('Uncaught Error: boom', 'app.js', 1, 1, new Error('boom'));
    await everyRetryDue();

    expect(sent().match(/"event":"\$exception"/g)).toHaveLength(1);
    expect(warned).not.toHaveBeenCalled();
    warned.mockRestore();
  });

  it('leave no trace of the User for the next visit', () => {
    const client = launch();
    client.identify(USER_ID, identity);

    client.dropQueue();

    expect(JSON.stringify({ ...localStorage }) + document.cookie).not.toContain(USER_ID);
  });
});

describe('the client that takes over after a drop', () => {
  const session = { user: { id: USER_ID, is_anonymous: false } };

  function launchAnswered(answer: string | null) {
    const client = launch(() => analytics.enabled());
    const analytics = createAnalytics({
      start: () => client,
      consent: memoryConsent(answer),
      appEnv: 'staging',
      reportsErrors: true,
    });
    return { analytics, client };
  }

  it.each([
    ['refused', 'off'],
    ['has not answered', null],
  ])('sends nothing for someone who %s', async (_case, answer) => {
    const { analytics, client } = launchAnswered(answer);
    analytics.setSession(session);

    analytics.dropQueuedUsage();
    analytics.setSession(null);
    analytics.track('signed_out');
    analytics.setSession(session);
    client.capture('past_the_first_gate');
    await everyRetryDue();
    window.dispatchEvent(new Event('pagehide'));

    expect(fetch).not.toHaveBeenCalled();
  });

  it('stops at a later refusal, and counts again after a later yes', async () => {
    const { analytics } = launchAnswered('on');
    analytics.dropQueuedUsage();

    analytics.setEnabled(false);
    analytics.track('signed_out');
    await everyRetryDue();
    expect(fetch).not.toHaveBeenCalled();

    analytics.setEnabled(true);
    analytics.track('signed_in', { method: 'email' });
    await everyRetryDue();
    expect(sent()).toContain('signed_in');
    expect(sent()).not.toContain('signed_out');
  });
});
