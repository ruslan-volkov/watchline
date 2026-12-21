import { createErrorReports } from './errorReportsCore';
import { postHogErrorReports } from './errorReportsClient';

const offline = jest.fn(() => Promise.reject(new Error('Network request failed')));

beforeEach(() => {
  globalThis.fetch = offline;
});

function postHogErrorReportsSending() {
  const errorReports = createErrorReports({
    start: postHogErrorReports({
      apiKey: 'phc_test',
      host: 'https://eu.i.posthog.com',
      storage: null,
    }),
    appEnv: 'production',
    release: '1.4.0',
  });
  const sent: { properties?: Record<string, unknown> }[] = [];
  errorReports.client?.on('capture', (message: { properties?: Record<string, unknown> }) =>
    sent.push(message),
  );
  return { client: errorReports.client, sent };
}

describe('the PostHog Error Report client', () => {
  it('drops person properties an exception was captured with', () => {
    const { client, sent } = postHogErrorReportsSending();

    client?.captureException(new Error('boom'), {
      $set: { email: 'ada@example.com' },
      $set_once: { first_name: 'Ada' },
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]?.properties).not.toHaveProperty('$set');
    expect(sent[0]?.properties).not.toHaveProperty('$set_once');
    expect(JSON.stringify(sent)).not.toContain('ada@example.com');
  });
});
