import type PostHog from 'posthog-react-native';
import { act } from 'react';
import { Text } from 'react-native';
import { createRoot, type TestInstance } from 'test-renderer';

import { postHogErrorReports } from '@/lib/errorReportsClient';
import { createErrorReports } from '@/lib/errorReportsCore';

import { ErrorReportBoundary } from './ErrorReportBoundary';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const offline = jest.fn(() => Promise.reject(new Error('Network request failed')));

beforeEach(() => {
  globalThis.fetch = offline;
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

let broken = true;

function MediaScreen() {
  if (broken) throw new TypeError('Cannot read "ada@example.com"');
  return <Text>media screen</Text>;
}

function errorReportsWithPostHog() {
  const errorReports = createErrorReports({
    start: postHogErrorReports({
      apiKey: 'phc_test',
      host: 'https://eu.i.posthog.com',
      storage: null,
    }),
    appEnv: 'production',
    release: '1.4.0',
  });
  const sent: { event: string; properties: Record<string, unknown> }[] = [];
  errorReports.client?.on(
    'capture',
    (message: { event: string; properties: Record<string, unknown> }) => sent.push(message),
  );
  return { errorReports, sent };
}

const texts = (root: TestInstance) =>
  root.queryAll((node) => node.type === 'Text').map((node) => node.children.join(''));

async function render(client: PostHog | null) {
  const root = createRoot();
  await act(async () => {
    root.render(
      <ErrorReportBoundary client={client}>
        <MediaScreen />
      </ErrorReportBoundary>,
    );
  });
  return root;
}

describe('ErrorReportBoundary', () => {
  beforeEach(() => {
    broken = true;
  });

  it('reports a render error through the allowlist and shows the fallback screen', async () => {
    const { errorReports, sent } = errorReportsWithPostHog();
    errorReports.navigated('/media/[id]');

    const root = await render(errorReports.client);

    expect(texts(root.container)).toEqual([
      'errorFallback.title',
      'errorFallback.body',
      'common.retry',
    ]);
    expect(sent).toHaveLength(1);
    expect(sent[0]?.event).toBe('$exception');
    expect(sent[0]?.properties).toMatchObject({
      $exception_list: [
        expect.objectContaining({ type: 'TypeError', value: 'Cannot read "<redacted>"' }),
      ],
      release: '1.4.0',
      app_env: 'production',
      route: '/media/[id]',
      console: [],
    });
    expect(sent[0]?.properties).not.toHaveProperty('$exception_component_stack');
    expect(JSON.stringify(sent)).not.toContain('ada@example.com');
  });

  it('lets the User try the screen again', async () => {
    const root = await render(null);
    broken = false;

    const [retry] = root.container.queryAll(
      (node) =>
        node.props.accessibilityRole === 'button' && typeof node.props.onClick === 'function',
    );
    await act(async () => retry?.props.onClick());

    expect(texts(root.container)).toEqual(['media screen']);
  });

  it('shows the fallback screen without a PostHog key', async () => {
    const root = await render(null);

    expect(texts(root.container)).toEqual([
      'errorFallback.title',
      'errorFallback.body',
      'common.retry',
    ]);
  });
});
