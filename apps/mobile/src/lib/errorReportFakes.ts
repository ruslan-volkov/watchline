import type { BeforeSend, ErrorReportClient } from './errorReportsCore';

function sdkException(error: Error, handled: boolean) {
  return {
    $exception_list: [
      {
        type: error.name,
        value: error.message,
        mechanism: { type: handled ? 'generic' : 'onerror', handled, synthetic: false },
        stacktrace: {
          type: 'raw',
          frames: [
            {
              platform: 'hermes',
              filename: 'index.android.bundle?platform=android',
              function: 'MediaScreen',
              lineno: 12,
              colno: 4,
              in_app: true,
            },
          ],
        },
      },
    ],
    $exception_level: handled ? 'error' : 'fatal',
    $lib: 'posthog-react-native',
    $lib_version: '4.90.1',
    $app_version: '1.4.0',
    $device_name: 'iPhone d’Ada',
    $session_id: 'session-1',
    $screen_name: '/media/603',
  };
}

export function fakeErrorClient({ storedId = 'anonymous-1' }: { storedId?: string } = {}) {
  const sent: { distinct_id: string; event: string; properties: Record<string, unknown> }[] = [];
  let beforeSend: BeforeSend | null = null;
  let distinctId = storedId;
  let anonymous = 1;
  const emit = (event: string, properties: Record<string, unknown>) => {
    const out = beforeSend?.({ event, properties });
    if (out)
      sent.push({ distinct_id: distinctId, event: out.event, properties: { ...out.properties } });
  };
  const client: ErrorReportClient = {
    identify: (userId) => {
      distinctId = userId;
    },
    reset: () => {
      anonymous += 1;
      distinctId = `anonymous-${anonymous}`;
    },
    getDistinctId: () => distinctId,
    ready: () => Promise.resolve(),
    captureException: (error, properties) =>
      emit('$exception', { ...sdkException(error as Error, true), ...properties }),
  };
  const start = jest.fn((hook: BeforeSend) => {
    beforeSend = hook;
    return client;
  });
  return {
    start,
    sent,
    emit,
    crash: (error: Error) => emit('$exception', sdkException(error, false)),
    captureException: (error: Error) => emit('$exception', sdkException(error, true)),
  };
}
