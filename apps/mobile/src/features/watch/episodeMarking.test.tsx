import { act } from 'react';
import { I18nextProvider } from 'react-i18next';
import { Alert, type AlertButton } from 'react-native';
import { createRoot } from 'test-renderer';

import type { ToastState } from '@/components/Toast';
import { successHaptic } from '@/lib/haptics';
import { i18n } from '@/lib/i18n';
import { type EntryChange, type MarkFlowSource, useMarkFlow } from '@watchline/client';
import { type CopyEpisode, type CopySeason, type MarkRef, seriesProgress } from '@watchline/domain';

import { type EpisodeMarking, useEpisodeMarking } from './useEpisodeMarking';

const mockConfetti = jest.fn();
jest.mock('@/components/Confetti', () => ({ useSeasonConfetti: () => mockConfetti }));
jest.mock('@/lib/haptics', () => ({ successHaptic: jest.fn(), tapHaptic: jest.fn() }));

const ep = (s: number, e: number): CopyEpisode => ({
  seasonNumber: s,
  episodeNumber: e,
  title: `Episode ${e}`,
  airDate: '2026-01-01',
});
const season = (n: number, count: number): CopySeason => ({
  seasonNumber: n,
  name: `Season ${n}`,
  isSpecial: n === 0,
  episodes: Array.from({ length: count }, (_, i) => ep(n, i + 1)),
});
const copy = {
  run: 'ended' as const,
  seasons: [season(0, 1), season(1, 2), season(2, 2), season(3, 2)],
};

const code = (e: MarkRef) => `S${e.seasonNumber}E${e.episodeNumber}`;
const change = (
  previousStatus: EntryChange['previousStatus'],
  status: EntryChange['entry']['status'] = 'watching',
): EntryChange => ({
  entry: {
    id: 'e1',
    user_id: 'u1',
    media_id: 'm1',
    status,
    paused: false,
    rating: null,
    started_at: null,
    finished_at: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    last_activity_at: '2026-01-01T00:00:00Z',
  },
  marks: [],
  previousStatus,
});

const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
const offer = jest.fn<void, [EntryChange]>();
const showToast = jest.fn<void, [ToastState]>();
let markEpisodes: jest.Mock<Promise<EntryChange>, [MarkRef[], 'manual' | 'cascade']>;
let unmarkEpisodes: jest.Mock<Promise<EntryChange>, [MarkRef[]]>;
let unmount = () => {};

function Probe(props: { source: MarkFlowSource; onRender(hook: EpisodeMarking): void }) {
  props.onRender(useEpisodeMarking(useMarkFlow(props.source), { offer, showToast }));
  return null;
}

function marking(watched: MarkRef[] = []): EpisodeMarking {
  const source: MarkFlowSource = {
    progress: seriesProgress(copy, watched, '2026-12-01'),
    isMarked: (e) => watched.some((w) => code(w) === code(e)),
    markEpisodes,
    unmarkEpisodes,
    setStatus: jest.fn(async () => change('watching')),
    removeEntry: jest.fn(async () => undefined),
  };
  let result: EpisodeMarking | null = null;
  const root = createRoot();
  act(() =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <Probe
          source={source}
          onRender={(hook) => {
            result = hook;
          }}
        />
      </I18nextProvider>,
    ),
  );
  unmount = () => act(() => root.unmount());
  if (!result) throw new Error('not rendered');
  return result;
}

const asked = () => alert.mock.calls[0];
async function answer(text: string) {
  const buttons = (asked()?.[2] ?? []) as AlertButton[];
  const button = buttons.find((b) => b.text === text);
  if (!button) throw new Error(`no button ${text}`);
  await act(async () => button.onPress?.());
}
const marked = () => markEpisodes.mock.calls.map(([refs, mode]) => [refs.map(code), mode]);

beforeEach(async () => {
  jest.clearAllMocks();
  markEpisodes = jest.fn(async (_refs: MarkRef[], _mode: 'manual' | 'cascade') =>
    change('watching'),
  );
  unmarkEpisodes = jest.fn(async (_refs: MarkRef[]) => change('watching'));
  await i18n.changeLanguage('fr');
});
afterEach(() => unmount());

describe('marking a whole Season', () => {
  it('marks it at once when no earlier Season has an unwatched Aired Episode', async () => {
    const { toggleSeason } = marking([ep(1, 1), ep(1, 2)]);
    await act(() => toggleSeason(2, false, null));

    expect(alert).not.toHaveBeenCalled();
    expect(marked()).toEqual([[['S2E1', 'S2E2'], 'manual']]);
    expect(successHaptic).toHaveBeenCalled();
  });

  it('asks about the earlier Episodes, in French', async () => {
    const { toggleSeason } = marking([ep(1, 1)]);
    await act(() => toggleSeason(3, false, null));

    expect(asked()?.[0]).toBe('Épisodes précédents non vus');
    expect(asked()?.[1]).toBe(
      '3 épisodes avant la saison 3 ne sont pas vus. Que veux-tu marquer ?',
    );
    expect(((asked()?.[2] ?? []) as AlertButton[]).map((b) => b.text)).toEqual([
      'Annuler',
      'Seulement cette saison',
      'Cette saison + les précédents',
    ]);
    expect(markEpisodes).not.toHaveBeenCalled();
  });

  it('asks in English', async () => {
    await i18n.changeLanguage('en');
    const { toggleSeason } = marking([ep(1, 1), ep(1, 2), ep(2, 1)]);
    await act(() => toggleSeason(3, false, null));

    expect(asked()?.[0]).toBe('Earlier episodes not watched');
    expect(asked()?.[1]).toBe('1 episode before Season 3 isn’t watched. What do you want to mark?');
    expect(((asked()?.[2] ?? []) as AlertButton[]).map((b) => b.text)).toEqual([
      'Cancel',
      'Only this season',
      'This season + the earlier ones',
    ]);
  });

  it('Cancel marks nothing, with no haptic and no confetti', async () => {
    const { toggleSeason } = marking();
    await act(() => toggleSeason(2, false, null));
    await answer('Annuler');

    expect(markEpisodes).not.toHaveBeenCalled();
    expect(successHaptic).not.toHaveBeenCalled();
    expect(mockConfetti).not.toHaveBeenCalled();
  });

  it('"Only this season" marks that Season alone', async () => {
    const { toggleSeason } = marking();
    await act(() => toggleSeason(2, false, null));
    await answer('Seulement cette saison');

    expect(marked()).toEqual([[['S2E1', 'S2E2'], 'manual']]);
    expect(successHaptic).toHaveBeenCalled();
    expect(mockConfetti).toHaveBeenCalledWith(null, true);
    expect(showToast).not.toHaveBeenCalled();
  });

  it('"This season + the earlier ones" marks them all, offers the Rating, and its Undo takes back exactly those Marks', async () => {
    const completed = change('watching', 'completed');
    markEpisodes.mockResolvedValue(completed);
    const { toggleSeason } = marking([ep(1, 1), ep(2, 1), ep(2, 2)]);
    await act(() => toggleSeason(3, false, null));
    await answer('Cette saison + les précédents');

    expect(marked()).toEqual([[['S1E2', 'S3E1', 'S3E2'], 'cascade']]);
    expect(successHaptic).toHaveBeenCalled();
    expect(offer).toHaveBeenCalledWith(completed);
    const toast = showToast.mock.calls[0]?.[0];
    expect(toast?.message).toBe('3 épisodes marqués vus');

    await act(async () => toast?.onUndo?.());
    expect(unmarkEpisodes.mock.calls.map(([refs]) => refs.map(code))).toEqual([
      ['S1E2', 'S3E1', 'S3E2'],
    ]);
  });

  it('never asks for the Specials', async () => {
    const { toggleSeason } = marking();
    await act(() => toggleSeason(0, false, null));

    expect(alert).not.toHaveBeenCalled();
    expect(marked()).toEqual([[['S0E1'], 'manual']]);
  });

  it('never asks when unmarking a Season', async () => {
    const { toggleSeason } = marking([ep(3, 1), ep(3, 2)]);
    await act(() => toggleSeason(3, true, null));

    expect(alert).not.toHaveBeenCalled();
    expect(unmarkEpisodes.mock.calls.map(([refs]) => refs.map(code))).toEqual([['S3E1', 'S3E2']]);
  });
});
