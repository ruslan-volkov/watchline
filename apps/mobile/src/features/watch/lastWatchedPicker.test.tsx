import { act } from 'react';
import { createRoot, type TestInstance } from 'test-renderer';

import type { MarkResult } from '@watchline/client';
import { type CopyEpisode, type CopySeason, type MarkRef, seriesProgress } from '@watchline/domain';

import { LastWatchedPicker } from './LastWatchedPicker';

const ep = (s: number, e: number, airDate: string | null = '2026-01-01'): CopyEpisode => ({
  seasonNumber: s,
  episodeNumber: e,
  title: `Episode ${e}`,
  airDate,
});
const season = (n: number, episodes: CopyEpisode[]): CopySeason => ({
  seasonNumber: n,
  name: `Season ${n}`,
  isSpecial: n === 0,
  episodes,
});
const aired = [
  season(0, [ep(0, 1)]),
  season(1, [ep(1, 1), ep(1, 2)]),
  season(2, [ep(2, 1), ep(2, 2), ep(2, 3, '2027-01-01')]),
];

let mockSeasons: CopySeason[] = aired;
const mockMarkEpisodes = jest.fn();
const mockUseMedia = jest.fn();
jest.mock('@watchline/client', () => ({
  useMarkFlow: jest.requireActual('@watchline/client').useMarkFlow,
  useMedia: (ref: unknown) => mockUseMedia(ref),
}));
jest.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({ colors: {} }) }));
jest.mock('@/lib/haptics', () => ({ successHaptic: jest.fn(), tapHaptic: jest.fn() }));
const mockAlert = jest.fn();
jest.mock('@/lib/alerts', () => ({ alertEpisodesNotSaved: (e: unknown) => mockAlert(e) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const onMarked = jest.fn<void, [MarkResult]>();
const onClose = jest.fn();
let unmount = () => {};

beforeEach(() => {
  jest.clearAllMocks();
  mockSeasons = aired;
  mockMarkEpisodes.mockResolvedValue({ entry: {}, marks: [], previousStatus: 'watching' });
  mockUseMedia.mockImplementation(() => {
    const copy = { run: 'running' as const, seasons: mockSeasons };
    return {
      copy,
      isLoading: false,
      progress: seriesProgress(copy, [], '2026-12-01'),
      isMarked: () => false,
      markEpisodes: mockMarkEpisodes,
    };
  });
});
afterEach(() => unmount());

async function show(tracked = true) {
  const root = createRoot();
  unmount = () => act(() => root.unmount());
  await act(async () =>
    root.render(
      <LastWatchedPicker
        tmdbId={1}
        title="Severance"
        tracked={tracked}
        onMarked={onMarked}
        onClose={onClose}
      />,
    ),
  );
  return root.container;
}

const find = (screen: TestInstance, testID: string) =>
  screen.queryAll((n) => n.props.testID === testID)[0];

async function tap(screen: TestInstance, testID: string) {
  const node = find(screen, testID);
  if (!node) throw new Error(`nothing with testID ${testID}`);
  await act(async () => node.props.onClick({ stopPropagation: () => {} }));
}

const markedRefs = () =>
  ((mockMarkEpisodes.mock.calls[0]?.[0] ?? []) as MarkRef[]).map(
    (e) => `S${e.seasonNumber}E${e.episodeNumber}`,
  );

describe('LastWatchedPicker', () => {
  it('Marks the Episode picked with every earlier one, and no Special', async () => {
    const screen = await show();
    await tap(screen, 'last-watched-season-2');
    await tap(screen, 'last-watched-s2e1');
    expect(mockMarkEpisodes).not.toHaveBeenCalled();
    await tap(screen, 'last-watched-confirm');

    expect(markedRefs()).toEqual(['S1E1', 'S1E2', 'S2E1']);
    expect(onMarked).toHaveBeenCalledTimes(1);
  });

  it('caught up Marks every Aired Episode', async () => {
    await tap(await show(), 'last-watched-caught-up');
    expect(markedRefs()).toEqual(['S1E1', 'S1E2', 'S2E1', 'S2E2']);
  });

  it('Later Marks nothing', async () => {
    await tap(await show(), 'last-watched-later');
    expect(onClose).toHaveBeenCalled();
    expect(mockMarkEpisodes).not.toHaveBeenCalled();
  });

  it('stays open and says so when the Marks are refused', async () => {
    const refused = new Error('refused');
    mockMarkEpisodes.mockRejectedValue(refused);
    await tap(await show(), 'last-watched-caught-up');
    expect(mockAlert).toHaveBeenCalledWith(refused);
    expect(onMarked).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('reads no Episodes until the Track is confirmed', async () => {
    const screen = await show(false);
    expect(mockUseMedia).not.toHaveBeenCalled();
    expect(find(screen, 'last-watched-later')).toBeDefined();
  });

  it('closes itself when nothing has Aired', async () => {
    mockSeasons = [season(1, [ep(1, 1, null)])];
    await show();
    expect(onClose).toHaveBeenCalled();
  });
});
