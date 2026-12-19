import { act, type ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { createRoot, type TestInstance } from 'test-renderer';

import { type ColorScheme, colorTokens } from '@watchline/tokens';

import { RatingSheet } from '@/components/RatingSheet';
import { NudgeSheet } from '@/features/recommendations/NudgeSheet';
import { RecommendSheet } from '@/features/recommendations/RecommendSheet';
import type { MediaSummary, RecommendationItem } from '@watchline/domain';

import Friends from '../../app/friends';
import Search from '../../app/search';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let mockScheme: ColorScheme = 'light';
jest.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ colors: jest.requireActual('@watchline/tokens').colorTokens[mockScheme] }),
}));
jest.mock('@/contexts/DensityContext', () => ({
  useDensity: () => ({ spacing: { screenPadding: 20 } }),
}));
const mockMutation = { mutate: jest.fn(), isPending: false };
jest.mock('@watchline/client', () => ({
  friendKeys: { all: ['friends'] },
  useFriends: () => ({
    acceptedFriends: [{ friendship: { id: 'f1' }, profile: { id: 'u1', username: 'marin' } }],
    incoming: [],
    outgoing: [],
    links: [],
    activityByUser: new Map(),
  }),
  useFriendMutations: () => ({ send: mockMutation, accept: mockMutation, remove: mockMutation }),
  useUserSearch: () => ({ data: [], isFetching: false }),
  useRecommendations: () => ({ items: [] }),
  useRecommendationMutations: () => ({ send: mockMutation, nudge: mockMutation }),
  useRemoveWithUndo: () => jest.fn(),
  useTrack: () => ({ add: jest.fn() }),
  useWatchEntries: () => ({ data: [] }),
  useMediaSearch: () => ({ data: [], isLoading: false }),
  useTrending: () => ({ data: [], isLoading: false }),
}));
jest.mock('@/features/watch/usePendingTracks', () => ({
  usePendingTracks: () => ({ run: jest.fn(), stateOf: () => 'idle' }),
}));
jest.mock('@/features/watch/useRatingOffer', () => ({
  useRatingOffer: () => ({ offer: jest.fn() }),
}));
jest.mock('@/hooks/usePullRefresh', () => ({
  usePullRefresh: () => ({ refreshing: false, onRefresh: jest.fn() }),
}));
jest.mock('@/components/Button', () => ({ Button: () => null }));
jest.mock('@/components/Avatar', () => ({ Avatar: () => null }));
jest.mock('@/components/RatingStars', () => ({ RatingStars: () => null }));
jest.mock('@/components/EmptyState', () => ({ EmptyState: () => null }));
jest.mock('@/components/SectionHeader', () => ({ SectionHeader: () => null }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/lib/haptics', () => ({ successHaptic: jest.fn(), tapHaptic: jest.fn() }));
jest.mock('@/lib/alerts', () => ({ alertTrackFailed: jest.fn() }));

const summary = { tmdbId: 1, mediaType: 'movie', title: 'Heat' } as MediaSummary;
const nudged = { rec: { id: 'r1', media: { title: 'Heat' } } } as RecommendationItem;
const noop = () => {};

const expectedEdge: Record<ColorScheme, string> = { light: '#A58E6D', dark: '#70655A' };

const fields: [string, () => ReactElement, string, 'input' | 'row'][] = [
  ['the Media Search box', () => <Search />, 'search-input', 'row'],
  ['the friends search', () => <Friends />, 'friends-search', 'row'],
  [
    'the nudge message',
    () => <NudgeSheet item={nudged} onClose={noop} onSent={noop} />,
    'nudge-message',
    'input',
  ],
  [
    'the recommend message',
    () => <RecommendSheet visible summary={summary} onClose={noop} onSent={noop} />,
    'recommend-message',
    'input',
  ],
  [
    'the rating notes',
    () => <RatingSheet visible title="Heat" onSubmit={noop} onSkip={noop} />,
    'rating-notes',
    'input',
  ],
];

async function edgeOf(element: ReactElement, testID: string, holder: 'input' | 'row') {
  const root = createRoot();
  await act(async () => root.render(element));
  const [input] = root.container.queryAll((n) => n.props.testID === testID);
  if (!input) throw new Error(`no field with testID ${testID}`);
  let node: TestInstance | null = input;
  if (holder === 'row') {
    node = input.parent;
    while (node && StyleSheet.flatten(node.props.style)?.flexDirection !== 'row') {
      node = node.parent;
    }
  }
  const style = StyleSheet.flatten(node?.props.style) ?? {};
  act(() => root.unmount());
  return { borderColor: style.borderColor, borderWidth: style.borderWidth };
}

describe.each(['light', 'dark'] as const)('in the %s theme', (scheme) => {
  beforeEach(() => {
    mockScheme = scheme;
  });

  it('the expected edge is the controlBorder token', () => {
    expect(colorTokens[scheme].controlBorder).toBe(expectedEdge[scheme]);
  });

  it.each(fields)('%s has a controlBorder edge', async (_name, render, testID, holder) => {
    expect(await edgeOf(render(), testID, holder)).toEqual({
      borderColor: expectedEdge[scheme],
      borderWidth: 1,
    });
  });
});
