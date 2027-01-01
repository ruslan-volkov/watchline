/** @jest-environment jsdom */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { useRemoveWithUndo, useTrack } from '@watchline/client';
import { EntryError, type MediaSummary, type WatchStatus } from '@watchline/domain';
import { Announcer } from '../announce/Announcer';
import { i18n } from '../i18n/i18n';
import { settlePopups } from '../lib/fakePopupEvents';
import { lastWatched } from '../lastWatched/lastWatched';
import { TitleStatus } from './TitleStatus';

jest.mock('@watchline/client', () => ({
  useTrack: jest.fn(),
  useRemoveWithUndo: jest.fn(),
}));

const highTide: MediaSummary = {
  tmdbId: 200001,
  mediaType: 'tv',
  title: 'High Tide',
  posterPath: null,
  releaseDate: '2024-03-01',
};
const add = jest.fn();
const setStatus = jest.fn();
const removeWithUndo = jest.fn();
let root: Root;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  const saved = async ({ status }: { status: WatchStatus }) => ({
    entry: { status },
    marks: [],
    previousStatus: null,
  });
  add.mockReset().mockImplementation(saved);
  setStatus.mockReset().mockImplementation(saved);
  removeWithUndo
    .mockReset()
    .mockReturnValue({ undo: jest.fn(), toastClosed: jest.fn(), whenCancelled: jest.fn() });
  jest.mocked(useTrack).mockReturnValue({ add, setStatus } as never);
  jest.mocked(useRemoveWithUndo).mockReturnValue(removeWithUndo);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  lastWatched.close();
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

async function show(status: WatchStatus | null) {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <TitleStatus
          item={highTide}
          tracked={status ? { mediaId: 'media-1', status } : undefined}
          surface="search"
          removable
        />
        <Announcer />
      </I18nextProvider>,
    ),
  );
}

const trigger = () => document.querySelector<HTMLElement>('[role="combobox"]');
const option = (name: string) =>
  [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((found) =>
    found.textContent?.startsWith(name),
  );
const announced = () => document.querySelector('[role="status"]')?.textContent;
const removeButton = () =>
  document.querySelector<HTMLElement>('[aria-label="Remove High Tide from your lists"]');

async function pick(name: string) {
  await act(async () => trigger()?.click());
  await settlePopups();
  const found = option(name);
  await act(async () => {
    found?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    found?.click();
  });
  await settlePopups();
}

const nowWatching = (previousStatus: WatchStatus | null) => ({
  entry: { status: 'watching' },
  marks: [],
  previousStatus,
});

describe('a title’s Status', () => {
  it('asks for the last Episode watched once a Series is Tracked as Watching', async () => {
    add.mockResolvedValue(nowWatching(null));
    await show(null);

    await pick('Watching');

    expect(add).toHaveBeenCalled();
    expect(lastWatched.getState()).toMatchObject({ tmdbId: 200001, title: 'High Tide' });
  });

  it('asks for the last Episode watched when a tracked Series moves to Watching', async () => {
    setStatus.mockResolvedValue(nowWatching('plan_to_watch'));
    await show('plan_to_watch');

    await pick('Watching');

    expect(lastWatched.getState()).toMatchObject({ tmdbId: 200001 });
  });

  it('Tracks from "Track", announces it, and keeps the focus on the Status that replaced "Add"', async () => {
    await show(null);

    await pick('Watching');
    await show('watching');

    expect(add).toHaveBeenCalledWith({ summary: highTide, status: 'watching' });
    expect(announced()).toBe('Added as Watching');
    expect(trigger()?.textContent).toBe('Watching');
    expect(document.activeElement).toBe(trigger());
  });

  it('changes a tracked title’s Status in place, and announces it', async () => {
    await show('watching');

    await pick('Completed');

    expect(setStatus).toHaveBeenCalledWith({ mediaId: 'media-1', status: 'completed' });
    expect(announced()).toBe('Moved to Completed');
  });

  it('says why Completed was refused, and offers it no more', async () => {
    setStatus.mockRejectedValue(new EntryError('not_all_aired', []));
    await show('watching');

    await pick('Completed');

    expect(document.querySelector('[role="alert"]')?.textContent).toMatch(/completed/i);
    expect(trigger()?.textContent).toBe('Watching');
    await act(async () => trigger()?.click());
    await settlePopups();
    expect(option('Completed')?.textContent).toBe('CompletedNot all out yet');
    expect(option('Completed')?.getAttribute('aria-disabled')).toBe('true');
  });

  it('holds a Remove and moves the focus to the new "Track"', async () => {
    await show('watching');

    await act(async () => removeButton()?.click());
    await show(null);

    expect(removeWithUndo).toHaveBeenCalledWith('media-1');
    expect(removeButton()).toBeNull();
    expect(trigger()?.textContent).toBe('Track');
    expect(document.activeElement).toBe(trigger());
  });
});
