/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { useMarkFlow, useMedia } from '@watchline/client';
import {
  type CopyEpisode,
  type CopySeason,
  EntryError,
  seriesProgress,
  type WatchStatus,
} from '@watchline/domain';
import { i18n } from '../i18n/i18n';
import { pressKey, settlePopups } from '../lib/fakePopupEvents';
import { buttonNamed, shownToasts } from '../lib/renderFakes';
import { toasts } from '../toast/appToasts';
import { Toaster } from '../toast/Toaster';
import { lastWatched } from './lastWatched';
import { LastWatchedHost } from './LastWatchedHost';

jest.mock('@watchline/client', () => ({
  useMedia: jest.fn(),
  useMarkFlow: jest.fn(),
}));

const TODAY = '2026-06-01';

const episode = (seasonNumber: number, episodeNumber: number, airDate: string | null) => ({
  seasonNumber,
  episodeNumber,
  title: `Tide ${seasonNumber}.${episodeNumber}`,
  airDate,
});

const season = (seasonNumber: number, episodes: CopyEpisode[]): CopySeason => ({
  seasonNumber,
  name: seasonNumber === 0 ? 'Specials' : `Season ${seasonNumber}`,
  isSpecial: seasonNumber === 0,
  episodes,
});

const TWO_SEASONS = [
  season(0, [episode(0, 1, '2024-01-01')]),
  season(1, [
    episode(1, 1, '2025-01-01'),
    episode(1, 2, '2025-01-08'),
    episode(1, 3, '2025-01-15'),
  ]),
  season(2, [
    episode(2, 1, '2026-01-01'),
    episode(2, 2, '2026-01-08'),
    episode(2, 3, '2026-09-01'),
  ]),
];

const mark = jest.fn();
const undo = jest.fn();
const rate = jest.fn();

const markedTo = (status: WatchStatus, count: number) => ({
  change: {
    entry: { id: 'entry-1', status, rating: null },
    marks: [],
    previousStatus: 'watching',
  },
  episodes: Array.from({ length: count }, (_, i) => ({ seasonNumber: 1, episodeNumber: i + 1 })),
  undo,
});

function showSeries(seasons: CopySeason[], loading = false) {
  const copy = { mediaType: 'tv', title: 'High Tide', run: 'running' as const, seasons };
  jest.mocked(useMedia).mockReturnValue({
    copy,
    isLoading: loading,
    progress: loading ? null : seriesProgress(copy, [], TODAY),
    rate,
  } as unknown as ReturnType<typeof useMedia>);
}

let root: Root;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  for (const fn of [mark, undo, rate]) fn.mockReset();
  mark.mockResolvedValue(markedTo('watching', 4));
  undo.mockResolvedValue(undefined);
  rate.mockResolvedValue(undefined);
  jest.mocked(useMarkFlow).mockReturnValue({ mark } as unknown as ReturnType<typeof useMarkFlow>);
  showSeries(TWO_SEASONS);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <LastWatchedHost />
        <Toaster />
      </I18nextProvider>,
    ),
  );
});

afterEach(async () => {
  await act(async () => lastWatched.close());
  await act(async () => root.unmount());
  for (const toast of toasts.getState()) toasts.dismiss(toast.id);
  document.body.replaceChildren();
});

const becameWatching = {
  entry: { status: 'watching' },
  marks: [],
  previousStatus: null,
} as unknown as Parameters<typeof lastWatched.ask>[0];

async function ask() {
  await act(async () =>
    lastWatched.ask(becameWatching, { mediaType: 'tv', tmdbId: 42, title: 'High Tide' }),
  );
  await settlePopups();
}

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const episodeButton = (code: string) =>
  [...(dialog()?.querySelectorAll('button') ?? [])].find((button) =>
    button.textContent?.startsWith(code),
  );
const seasonButtons = () =>
  [...(dialog()?.querySelectorAll('[aria-label="Seasons"] button') ?? [])].map(
    (button) => button.textContent,
  );
const click = (button: HTMLElement | undefined) => act(async () => button?.click());

describe('“Last episode watched?”', () => {
  it('opens on Season 1 with nothing picked, named by its question and the Series', async () => {
    await ask();

    const title = document.getElementById(dialog()?.getAttribute('aria-labelledby') ?? '');
    expect(title?.textContent).toBe('Last episode watched?');
    expect(dialog()?.textContent).toContain('High Tide');
    expect(dialog()?.contains(document.activeElement)).toBe(true);
    expect(episodeButton('E1')?.textContent).toContain('Tide 1.1');
    expect(buttonNamed('Pick an episode')?.disabled).toBe(true);
  });

  it('lists the numbered Seasons and leaves the Specials out', async () => {
    await ask();

    expect(seasonButtons()).toEqual(['Season 1', 'Season 2']);
    expect(dialog()?.textContent).not.toContain('Tide 0.1');
  });

  it('shows no Seasons to choose from when there is only one', async () => {
    showSeries([TWO_SEASONS[1] as CopySeason]);

    await ask();

    expect(seasonButtons()).toEqual([]);
    expect(episodeButton('E3')).toBeDefined();
  });

  it('greys an Episode not Aired, with its date, and can’t pick it', async () => {
    await ask();
    await click(buttonNamed('Season 2'));

    const notOut = episodeButton('E3');
    expect(notOut?.disabled).toBe(true);
    expect(notOut?.textContent).toContain('September 1, 2026');
  });

  it('includes every earlier Aired Episode, in earlier Seasons too, without saving', async () => {
    await ask();
    await click(buttonNamed('Season 2'));
    await click(episodeButton('E1'));
    await click(buttonNamed('Season 1'));

    expect(['E1', 'E2', 'E3'].map((code) => episodeButton(code)?.textContent)).toEqual([
      expect.stringContaining('Included'),
      expect.stringContaining('Included'),
      expect.stringContaining('Included'),
    ]);
    expect(buttonNamed('Mark up to S2 E1')?.disabled).toBe(false);
    expect(mark).not.toHaveBeenCalled();
  });

  it('Marks the picked Episode with every earlier one, then offers Undo', async () => {
    await ask();
    await click(buttonNamed('Season 2'));
    await click(episodeButton('E1'));

    await click(buttonNamed('Mark up to S2 E1'));
    await settlePopups();

    expect(mark).toHaveBeenCalledWith(
      expect.objectContaining({ seasonNumber: 2, episodeNumber: 1 }),
      {
        withEarlier: true,
      },
    );
    expect(dialog()).toBeNull();
    expect(shownToasts()).toEqual(['4 episodes marked watched']);
    await click(buttonNamed('Undo'));
    expect(undo).toHaveBeenCalledTimes(1);
  });

  it('Marks up to the last Aired Episode for “I’m caught up”', async () => {
    await ask();

    await click(buttonNamed('I’m caught up'));
    await settlePopups();

    expect(mark).toHaveBeenCalledWith(
      expect.objectContaining({ seasonNumber: 2, episodeNumber: 2 }),
      {
        withEarlier: true,
      },
    );
    expect(shownToasts()).toEqual(['4 episodes marked watched']);
  });

  it('offers the Rating when “I’m caught up” completes the Series, and the Undo after it', async () => {
    mark.mockResolvedValue(markedTo('completed', 5));
    await ask();

    await click(buttonNamed('I’m caught up'));
    await settlePopups();

    const title = document.getElementById(dialog()?.getAttribute('aria-labelledby') ?? '');
    expect(title?.textContent).toBe('Rate High Tide');
    expect(shownToasts()).toEqual([]);
    await click(buttonNamed('Skip'));
    await settlePopups();
    expect(dialog()).toBeNull();
    expect(shownToasts()).toEqual(['5 episodes marked watched']);
  });

  it('Marks nothing for “Later”', async () => {
    await ask();

    await click(buttonNamed('Later'));
    await settlePopups();

    expect(dialog()).toBeNull();
    expect(mark).not.toHaveBeenCalled();
    expect(lastWatched.getState()).toBeNull();
  });

  it('closes on Escape, Marking nothing', async () => {
    await ask();

    await pressKey('Escape');
    await settlePopups();

    expect(dialog()).toBeNull();
    expect(mark).not.toHaveBeenCalled();
  });

  it('reports a refused Mark and stays open', async () => {
    mark.mockRejectedValue(new EntryError('not_aired', [{ seasonNumber: 2, episodeNumber: 2 }]));
    await ask();

    await click(buttonNamed('I’m caught up'));
    await settlePopups();

    expect(dialog()?.querySelector('[role="alert"]')?.textContent).toBe('S2E2 hasn’t aired yet.');
    expect(buttonNamed('Later')).toBeDefined();
  });

  it('isn’t asked when nothing has Aired', async () => {
    showSeries([season(1, [episode(1, 1, '2027-01-01')])]);

    await ask();

    expect(dialog()).toBeNull();
    expect(lastWatched.getState()).toBeNull();
  });

  it('waits for the Series to load before it opens', async () => {
    showSeries(TWO_SEASONS, true);

    await ask();

    expect(dialog()).toBeNull();
    expect(lastWatched.getState()).not.toBeNull();
  });
});
