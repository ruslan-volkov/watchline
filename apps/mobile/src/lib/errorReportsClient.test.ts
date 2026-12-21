import { createErrorReports } from './errorReportsCore';
import { postHogErrorReports } from './errorReportsClient';
import {
  memoryStorage,
  postHogAccepts,
  settled,
  shutDownAfterTheTest,
  shutDownStartedClients,
} from './fakePostHog';

jest.mock('@posthog/react-native-plugin', () =>
  jest.requireActual('./fakePostHog').fakeNativePlugin(),
);

const nativeSdk = jest.requireMock('@posthog/react-native-plugin') as Record<string, jest.Mock>;

type GlobalHandler = (error: unknown, isFatal?: boolean) => unknown;
let globalHandler: GlobalHandler = () => undefined;
const errorUtils = {
  getGlobalHandler: () => () => undefined,
  setGlobalHandler: (handler: GlobalHandler) => {
    globalHandler = handler;
  },
};

beforeEach(() => {
  globalThis.fetch = postHogAccepts;
  Object.assign(globalThis, { ErrorUtils: errorUtils });
  jest.clearAllMocks();
});

afterEach(shutDownStartedClients);

function postHogErrorReportsSending(storage: ReturnType<typeof memoryStorage> | null = null) {
  const errorReports = createErrorReports({
    start: postHogErrorReports({
      apiKey: 'phc_test',
      host: 'https://eu.i.posthog.com',
      storage,
    }),
    appEnv: 'production',
    release: '1.4.0',
  });
  const sent: { properties?: Record<string, unknown> }[] = [];
  errorReports.client?.on('capture', (message: { properties?: Record<string, unknown> }) =>
    sent.push(message),
  );
  if (errorReports.client) shutDownAfterTheTest(errorReports.client);
  return { errorReports, client: errorReports.client, sent };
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

  it('never sets up the native SDK, so it cannot opt the device back in to native crashes', async () => {
    postHogErrorReportsSending(memoryStorage());
    await settled();

    expect(nativeSdk.setup).not.toHaveBeenCalled();
    expect(nativeSdk.setOptOut).not.toHaveBeenCalled();
  });

  it('sends a fatal JavaScript error itself, with only the Error Report allowlist', async () => {
    const { errorReports, sent } = postHogErrorReportsSending(memoryStorage());
    errorReports.setPerson('user-1', false);
    errorReports.navigated('/media/[id]');
    await settled();

    await globalHandler(new Error('Could not load "Dune" for ada@example.com'), true);
    await settled();

    expect(nativeSdk.captureFatalException).not.toHaveBeenCalled();
    expect(sent).toHaveLength(1);
    const properties = sent[0]?.properties ?? {};
    expect(Object.keys(properties).sort()).toEqual(
      [
        '$exception_level',
        '$exception_list',
        '$lib',
        '$lib_version',
        '$process_person_profile',
        'app_env',
        'breadcrumbs',
        'console',
        'distinct_id',
        'release',
        'route',
      ].sort(),
    );
    expect(properties).toMatchObject({
      $exception_level: 'fatal',
      app_env: 'production',
      release: '1.4.0',
      route: '/media/[id]',
    });
    expect(properties.distinct_id).not.toBe('user-1');
    expect(JSON.stringify(properties)).not.toMatch(/Dune|ada@example\.com/);
  });

  it('still tells the native SDK which fatal it reported, so its own copy of the crash is dropped', async () => {
    postHogErrorReportsSending(memoryStorage());
    await settled();

    await globalHandler(new Error('boom'), true);

    expect(nativeSdk.markFatalExceptionHandled).toHaveBeenCalledWith('Error: boom');
  });
});
