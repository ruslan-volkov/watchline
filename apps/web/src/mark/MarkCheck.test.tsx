/** @jest-environment jsdom */
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { useEntryMutations, useMarkEpisodes, useTrack, useWatchEntries } from '@watchline/client';
import { EntryError, type WatchStatus } from '@watchline/domain';
import { Announcer } from '../announce/Announcer';
import { i18n } from '../i18n/i18n';
import { pressKey, settlePopups } from '../lib/fakePopupEvents';
import { buttonNamed } from '../lib/renderFakes';
import { toasts } from '../toast/appToasts';
import { Toaster } from '../toast/Toaster';
import { type MarkTarget, titleRow } from './markTarget';
import { MarkCheck } from './MarkCheck';
import { Marking } from './Marking';

jest.mock('@watchline/client', () => ({
  useMarkEpisodes: jest.fn(),
  useTrack: jest.fn(),
  useEntryMutations: jest.fn(),
  useWatchEntries: jest.fn(),
}));

const mark = jest.fn();
const unmark = jest.fn();
const setStatus = jest.fn();
const update = jest.fn();
const remove = jest.fn();

const change = (
  mediaId: string,
  status: WatchStatus,
  previousStatus: WatchStatus | null,
  rating: number | null = null,
) => ({
  entry: { id: `entry-${mediaId}`, media_id: mediaId, status, rating, notes: null },
  marks: [],
  previousStatus,
});

const severance: MarkTarget = {
  mediaId: 'severance',
  entryId: 'entry-severance',
  title: 'Severance',
  episode: { seasonNumber: 2, episodeNumber: 5 },
};
const dune: MarkTarget = { mediaId: 'dune', entryId: 'entry-dune', title: 'Dune' };
const bitterRoots: MarkTarget = {
  mediaId: 'bitter-roots',
  entryId: 'entry-bitter-roots',
  title: 'Bitter Roots',
  episode: { seasonNumber: 1, episodeNumber: 8 },
};

const HEADING = 'Out now';
let root: Root;
let leave: (mediaId: string) => void = () => {};

function Titles({ targets }: { targets: MarkTarget[] }) {
  const [shown, setShown] = useState(targets);
  leave = (mediaId) => setShown((was) => was.filter((target) => target.mediaId !== mediaId));
  return (
    <section aria-labelledby="out-now">
      <h2 id="out-now">{HEADING}</h2>
      <ul>
        {shown.map((target) => (
          <li key={target.mediaId} {...titleRow(target.mediaId)}>
            <a href={`/media/${target.mediaId}`}>{target.title}</a>
            <MarkCheck target={target} />
          </li>
        ))}
      </ul>
    </section>
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('en');
  for (const fn of [mark, unmark, setStatus, update, remove]) fn.mockReset();
  jest.mocked(useMarkEpisodes).mockReturnValue({ mark, unmark });
  jest.mocked(useTrack).mockReturnValue({ add: jest.fn(), setStatus } as never);
  jest
    .mocked(useEntryMutations)
    .mockReturnValue({ update: { mutateAsync: update }, remove: { mutateAsync: remove } } as never);
  jest.mocked(useWatchEntries).mockReturnValue({ data: [] } as never);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  for (const toast of toasts.getState()) act(() => toasts.dismiss(toast.id));
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

async function show(targets: MarkTarget[]) {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <Marking surface="home">
          <Titles targets={targets} />
        </Marking>
        <Announcer />
        <Toaster />
      </I18nextProvider>,
    ),
  );
}

const check = (name: string) =>
  document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
const press = async (name: string) => {
  await act(async () => {
    check(name)?.focus();
    check(name)?.click();
  });
  await settlePopups();
};
const shownToasts = () =>
  [...document.querySelectorAll('[aria-label="Notifications"] li p')].map((p) => p.textContent);
const announced = () => document.querySelector('[role="status"]')?.textContent;
const undo = async () => {
  await act(async () => buttonNamed('Undo')?.click());
  await settlePopups();
};
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');

describe('the round Mark', () => {
  it('is named by its words, for the Next Episode or a Movie', async () => {
    await show([severance, dune]);

    expect(check('Mark S2 E5')).not.toBeNull();
    expect(check('Mark as watched')).not.toBeNull();
  });

  it('is named in French', async () => {
    await act(async () => i18n.changeLanguage('fr'));
    await show([severance, dune]);

    expect(check('Marquer S2 E5')).not.toBeNull();
    expect(check('Marquer comme vu')).not.toBeNull();
  });

  it('is a target of at least 40px', async () => {
    await show([severance]);

    expect(check('Mark S2 E5')?.className).toMatch(/\bsize-10\b/);
  });
});

describe('a Mark from a list', () => {
  it('Marks the Next Episode and names it in a toast, which is announced', async () => {
    mark.mockResolvedValue(change('severance', 'watching', 'watching'));
    await show([severance]);

    await press('Mark S2 E5');

    expect(mark).toHaveBeenCalledWith({
      mediaId: 'severance',
      entryId: 'entry-severance',
      episodes: [{ seasonNumber: 2, episodeNumber: 5 }],
      mode: 'next',
    });
    expect(shownToasts()).toEqual(['Severance S2 E5 watched']);
    expect(announced()).toBe('Severance S2 E5 watched');
  });

  it('takes the Episode back on Undo, and leaves the Status the Unmark left', async () => {
    mark.mockResolvedValue(change('severance', 'watching', 'watching'));
    unmark.mockResolvedValue(change('severance', 'watching', 'watching'));
    await show([severance]);
    await press('Mark S2 E5');

    await undo();

    expect(unmark).toHaveBeenCalledWith({
      mediaId: 'severance',
      entryId: 'entry-severance',
      episodes: [{ seasonNumber: 2, episodeNumber: 5 }],
    });
    expect(setStatus).not.toHaveBeenCalled();
    expect(shownToasts()).toEqual([]);
  });

  it('puts a Plan to Watch Series back to Plan to Watch on Undo', async () => {
    mark.mockResolvedValue(change('severance', 'watching', 'plan_to_watch'));
    unmark.mockResolvedValue(change('severance', 'watching', 'watching'));
    await show([severance]);
    await press('Mark S2 E5');

    await undo();

    expect(setStatus).toHaveBeenCalledWith({ mediaId: 'severance', status: 'plan_to_watch' });
  });

  it('completes a Movie, offers the Rating, and shows the toast once the dialog closes', async () => {
    setStatus.mockResolvedValue(change('dune', 'completed', 'plan_to_watch'));
    await show([dune]);

    await press('Mark as watched');

    expect(setStatus).toHaveBeenCalledWith({ mediaId: 'dune', status: 'completed' });
    expect(dialog()?.textContent).toContain('Rate Dune');
    expect(shownToasts()).toEqual([]);

    await act(async () => buttonNamed('Skip')?.click());
    await settlePopups();

    expect(dialog()).toBeNull();
    expect(shownToasts()).toEqual(['Dune watched']);
  });

  it('opens the Rating dialog on the notes the entry already has', async () => {
    setStatus.mockResolvedValue(change('dune', 'completed', 'plan_to_watch'));
    jest
      .mocked(useWatchEntries)
      .mockReturnValue({ data: [{ id: 'entry-dune', rating: 4, notes: 'Loved it' }] } as never);
    await show([dune]);

    await press('Mark as watched');

    expect(document.querySelector('textarea')?.value).toBe('Loved it');
    expect(document.querySelector('[role="combobox"]')?.textContent).toContain('4 / 5');
  });

  it('puts a completed Movie back to Plan to Watch on Undo, without touching its Rating', async () => {
    setStatus
      .mockResolvedValueOnce(change('dune', 'completed', 'plan_to_watch'))
      .mockResolvedValueOnce(change('dune', 'plan_to_watch', 'completed'));
    await show([dune]);
    await press('Mark as watched');
    await act(async () => buttonNamed('Skip')?.click());
    await settlePopups();

    await undo();

    expect(setStatus).toHaveBeenLastCalledWith({ mediaId: 'dune', status: 'plan_to_watch' });
    expect(update).not.toHaveBeenCalled();
  });

  it('keeps the Rating given in the dialog when Undo takes back a Mark that completed a Series', async () => {
    mark.mockResolvedValue(change('bitter-roots', 'completed', 'watching'));
    unmark.mockResolvedValue(change('bitter-roots', 'watching', 'completed', 0.5));
    update.mockResolvedValue(undefined);
    await show([bitterRoots]);
    await press('Mark S1 E8');
    expect(dialog()?.textContent).toContain('Rate Bitter Roots');

    await act(async () => document.querySelector<HTMLElement>('[role="combobox"]')?.focus());
    await pressKey('ArrowDown');
    await settlePopups();
    await pressKey('ArrowDown');
    await act(async () => (document.activeElement as HTMLElement | null)?.click());
    await settlePopups();
    await act(async () => buttonNamed('Save')?.click());
    await settlePopups();

    expect(update).toHaveBeenCalledWith({
      entryId: 'entry-bitter-roots',
      patch: { rating: 0.5, notes: null },
    });
    expect(shownToasts()).toEqual(['Bitter Roots S1 E8 watched']);

    await undo();

    expect(unmark).toHaveBeenCalledWith({
      mediaId: 'bitter-roots',
      entryId: 'entry-bitter-roots',
      episodes: [{ seasonNumber: 1, episodeNumber: 8 }],
    });
    expect(setStatus).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('replaces the toast of the Mark before it', async () => {
    mark.mockResolvedValue(change('severance', 'watching', 'watching'));
    setStatus.mockResolvedValue(change('dune', 'watching', 'plan_to_watch'));
    await show([severance, dune]);

    await press('Mark S2 E5');
    await press('Mark as watched');

    expect(shownToasts()).toEqual(['Dune watched']);
  });

  it('reports a refused Mark once, with the reason', async () => {
    mark.mockRejectedValue(new EntryError('entry_not_found', []));
    await show([severance]);

    await press('Mark S2 E5');

    expect(shownToasts()).toEqual(['This title is no longer on your lists.']);
  });

  it('leaves any other failed Mark to the toast every failed change shows', async () => {
    mark.mockRejectedValue(new Error('network down'));
    await show([severance]);

    await press('Mark S2 E5');

    expect(shownToasts()).toEqual([]);
  });
});

describe('the focus after a Mark', () => {
  it('goes to the next title when the Mark takes this one out of the list', async () => {
    mark.mockImplementation(async () => {
      leave('severance');
      return change('severance', 'watching', 'watching');
    });
    await show([severance, bitterRoots]);

    await press('Mark S2 E5');

    expect(document.activeElement?.textContent).toBe('Bitter Roots');
  });

  it("goes to the list's heading when no title is left after it", async () => {
    mark.mockImplementation(async () => {
      leave('bitter-roots');
      return change('bitter-roots', 'watching', 'watching');
    });
    await show([severance, bitterRoots]);

    await press('Mark S1 E8');

    expect(document.activeElement?.textContent).toBe('Out now');
  });

  it('stays on the Mark when the title stays in the list', async () => {
    mark.mockResolvedValue(change('severance', 'watching', 'watching'));
    await show([severance, bitterRoots]);

    await press('Mark S2 E5');

    expect(document.activeElement).toBe(check('Mark S2 E5'));
  });

  it('goes to the next title once the Rating dialog closes, when the title left meanwhile', async () => {
    setStatus.mockImplementation(async () => {
      leave('dune');
      return change('dune', 'completed', 'plan_to_watch');
    });
    await show([dune, severance]);
    await press('Mark as watched');

    await act(async () => buttonNamed('Skip')?.click());
    await settlePopups();

    expect(document.activeElement?.textContent).toBe('Severance');
  });
});
