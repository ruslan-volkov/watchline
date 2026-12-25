import { act } from 'react';
import { createRoot } from 'test-renderer';

import { trackScreen } from '@/lib/analytics';

import { AnalyticsProvider } from './AnalyticsContext';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let mockPathname = '/';
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  usePathname: () => mockPathname,
  useGlobalSearchParams: () => ({ ...mockParams }),
}));
jest.mock('@watchline/client', () => ({
  useAuth: () => ({ session: null, profile: null }),
}));
jest.mock('@/lib/analytics', () => ({
  ...jest.requireActual('@/lib/analytics'),
  initAnalytics: () => Promise.resolve(),
  isAnalyticsEnabled: () => true,
  setAnalyticsEnabled: jest.fn(),
  identify: jest.fn(),
  resetIdentity: jest.fn(),
  trackScreen: jest.fn(),
}));

const mockTrackScreen = jest.mocked(trackScreen);

async function open(pathname: string, params: Record<string, string>) {
  mockPathname = pathname;
  mockParams = params;
  const root = createRoot();
  await act(async () => {
    root.render(<AnalyticsProvider>{null}</AnalyticsProvider>);
  });
  return root;
}

async function rerender(root: ReturnType<typeof createRoot>) {
  await act(async () => {
    root.render(<AnalyticsProvider>{null}</AnalyticsProvider>);
  });
}

beforeEach(() => {
  mockTrackScreen.mockClear();
});

describe('AnalyticsProvider screen events', () => {
  it('sends one screen event per navigation, however often the provider renders', async () => {
    const root = await open('/media/550', { id: '550', type: 'movie' });
    await rerender(root);
    await rerender(root);

    expect(mockTrackScreen).toHaveBeenCalledTimes(1);
    expect(mockTrackScreen).toHaveBeenCalledWith('/media/[id]', {
      tmdb_id: 550,
      media_type: 'movie',
    });
  });

  it('sends a new event when moving from one friend to another, without either friend', async () => {
    const root = await open('/friend/3f1a7c9e-2b4d-4a6f-8c1e-9d0b7a5f3c21', {
      id: '3f1a7c9e-2b4d-4a6f-8c1e-9d0b7a5f3c21',
      name: 'alice',
    });
    mockPathname = '/friend/0b6c2d4e-1f3a-4b5c-9d7e-8a2f6c4b1e09';
    mockParams = { id: '0b6c2d4e-1f3a-4b5c-9d7e-8a2f6c4b1e09', name: 'bob' };
    await rerender(root);

    expect(mockTrackScreen.mock.calls).toEqual([
      ['/friend/[id]', {}],
      ['/friend/[id]', {}],
    ]);
  });
});
