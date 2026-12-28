import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, type ReactElement } from 'react';
import { I18nextProvider } from 'react-i18next';
import { createRoot, type TestInstance } from 'test-renderer';

import { ClientProvider, createClient, createMediaProvider } from '@watchline/client';
import { i18n } from '@/lib/i18n';

import MediaDetail from '../../../app/media/[id]';
import Search from '../../../app/search';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mockTracked = { id: 'e1', media_id: 'm1', status: 'watching', rating: null, notes: null };
jest.mock('@watchline/client', () => ({
  ...jest.requireActual('@watchline/client'),
  useMedia: () => ({ entry: mockTracked, copy: null, progress: null, isLoading: false }),
  useMarkFlow: () => ({}),
  useDownloads: () => ({ enabled: false }),
  useWatchEntries: () => ({ data: [] }),
  useTrack: () => ({ add: jest.fn() }),
  useRemoveWithUndo: () => jest.fn(),
}));
jest.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock('@/contexts/DensityContext', () => ({ useDensity: () => ({ spacing: {} }) }));
jest.mock('@/features/nas/NasConfigContext', () => ({ useNasConfig: () => ({ config: {} }) }));
jest.mock('@/features/media/MediaHero', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    MediaHero: ({ details }: { details: { title: string } }) => <Text>{details.title}</Text>,
  };
});
jest.mock('@/components/ListRow', () => {
  const { Text } = jest.requireActual('react-native');
  return { ListRow: ({ title }: { title: string }) => <Text>{title}</Text> };
});
jest.mock('@/components/Button', () => {
  const { Text } = jest.requireActual('react-native');
  return { Button: ({ label }: { label: string }) => <Text>{label}</Text> };
});
jest.mock('@/components/Confetti', () => ({ useSeasonConfetti: () => jest.fn() }));
jest.mock('@/components/ProgressBar', () => ({ ProgressBar: () => null }));
jest.mock('@/components/SectionHeader', () => ({ SectionHeader: () => null }));
jest.mock('@/components/RatingSheet', () => ({ RatingSheet: () => null }));
jest.mock('@/components/RatingStars', () => ({ RatingStars: () => null }));
jest.mock('@/components/StatusSheet', () => ({ StatusSheet: () => null }));
jest.mock('@/components/Toast', () => ({ Toast: () => null }));
jest.mock('@/features/nas/DownloadControls', () => ({ DownloadRow: () => null }));
jest.mock('@/features/recommendations/RecommendSheet', () => ({ RecommendSheet: () => null }));
jest.mock('@/features/watch/SeasonSection', () => ({ SeasonSection: () => null }));
jest.mock('@/features/watch/StatusSegments', () => ({ StatusSegments: () => null }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({ id: '438631', type: 'movie' }),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/lib/haptics', () => ({ successHaptic: jest.fn(), tapHaptic: jest.fn() }));

const realFetch = global.fetch;
const answer = jest.fn<Promise<Response>, []>();
const queries = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
const client = createClient({
  url: 'http://localhost:54321',
  anonKey: 'anon',
  storage: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
});

const replying = (status: number, body: unknown) => async () =>
  ({ ok: status < 400, status, json: async () => body }) as Response;

const FAILURES: [string, () => Promise<Response>][] = [
  ['the network fails', () => Promise.reject(new TypeError('Network request failed'))],
  [
    'TMDB takes too long',
    () => Promise.reject(new DOMException('signal timed out', 'TimeoutError')),
  ],
  ['TMDB is down', replying(503, {})],
];

let unmount = () => {};

async function show(screen: ReactElement): Promise<TestInstance> {
  const root = createRoot();
  unmount = () => act(() => root.unmount());
  await act(async () =>
    root.render(
      <QueryClientProvider client={queries}>
        <ClientProvider
          client={client}
          supabaseUrl="http://localhost:54321"
          catalogue={createMediaProvider({ tmdbAccessToken: 'token', language: 'en' })}
          track={() => {}}
          session={null}
          language="en"
        >
          <I18nextProvider i18n={i18n}>{screen}</I18nextProvider>
        </ClientProvider>
      </QueryClientProvider>,
    ),
  );
  await settle();
  return root.container;
}

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 0)));

const has = (screen: TestInstance, text: string) =>
  screen.queryAll((node) => node.children.includes(text)).length > 0;

async function retry(screen: TestInstance) {
  const label = i18n.t('common.retry');
  let [node]: (TestInstance | null)[] = screen.queryAll((n) => n.children.includes(label));
  while (node && typeof node.props.onClick !== 'function') node = node.parent;
  if (!node) throw new Error('no retry button');
  await act(async () => node.props.onClick({ stopPropagation: () => {} }));
  await settle();
}

async function type(screen: TestInstance, query: string) {
  const [input] = screen.queryAll((n) => n.props.testID === 'search-input');
  jest.useFakeTimers();
  await act(async () => input.props.onChangeText(query));
  await act(async () => jest.advanceTimersByTimeAsync(300));
  await act(async () => jest.runOnlyPendingTimersAsync());
  jest.useRealTimers();
}

const FIRST_RENDER_LOADS_REACT_NATIVE_MS = 30_000;

beforeAll(async () => {
  await i18n.changeLanguage('en');
  global.fetch = answer as unknown as typeof fetch;
  answer.mockImplementation(replying(404, {}));
  await show(<MediaDetail />);
  unmount();
}, FIRST_RENDER_LOADS_REACT_NATIVE_MS);

afterEach(() => {
  unmount();
  queries.clear();
});

afterAll(() => {
  global.fetch = realFetch;
});

describe.each(FAILURES)('when %s', (_, fail) => {
  beforeEach(() => answer.mockImplementation(fail));

  it('Media details says the page could not be loaded, and never offers to remove the title', async () => {
    const screen = await show(<MediaDetail />);

    expect(has(screen, i18n.t('media.notFoundTitle'))).toBe(false);
    expect(has(screen, i18n.t('media.notFoundBody'))).toBe(false);
    expect(has(screen, i18n.t('media.remove'))).toBe(false);
    expect(has(screen, i18n.t('media.failedTitle'))).toBe(true);
  });

  it('Media details loads on a retry', async () => {
    const screen = await show(<MediaDetail />);
    answer.mockImplementation(replying(200, { id: 438631, title: 'Dune' }));

    await retry(screen);

    expect(has(screen, 'Dune')).toBe(true);
  });

  it('Trending says it failed, and loads on a retry', async () => {
    const screen = await show(<Search />);
    expect(has(screen, i18n.t('search.failedTitle'))).toBe(true);
    expect(has(screen, i18n.t('search.emptyTitle'))).toBe(false);
    answer.mockImplementation(
      replying(200, { results: [{ id: 438631, media_type: 'movie', title: 'Dune' }] }),
    );

    await retry(screen);

    expect(has(screen, 'Dune')).toBe(true);
  });

  it('a Media Search says it failed, not that there are no results', async () => {
    const screen = await show(<Search />);

    await type(screen, 'dune');

    expect(has(screen, i18n.t('search.noResults'))).toBe(false);
    expect(has(screen, i18n.t('search.failedTitle'))).toBe(true);
  });
});

describe('when TMDB does answer', () => {
  it('Media details says a title TMDB does not know was not found, and offers to remove it', async () => {
    answer.mockImplementation(replying(404, {}));

    const screen = await show(<MediaDetail />);

    expect(has(screen, i18n.t('media.notFoundTitle'))).toBe(true);
    expect(has(screen, i18n.t('media.remove'))).toBe(true);
    expect(has(screen, i18n.t('media.failedTitle'))).toBe(false);
  });

  it('a Media Search that matches nothing says there are no results', async () => {
    answer.mockImplementation(replying(200, { results: [] }));
    const screen = await show(<Search />);

    await type(screen, 'zzzz');

    expect(has(screen, i18n.t('search.noResults'))).toBe(true);
    expect(has(screen, i18n.t('search.failedTitle'))).toBe(false);
  });
});
