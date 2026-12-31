/** @jest-environment jsdom */
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { useMediaSearch, useTrending, useWatchEntries } from '@watchline/client';
import type { MediaSummary } from '@watchline/domain';
import { Announcer } from '../announce/Announcer';
import { i18n } from '../i18n/i18n';
import { SearchResults } from './SearchResults';

jest.mock('@watchline/client', () => ({
  useMediaSearch: jest.fn(),
  useTrending: jest.fn(),
  useWatchEntries: jest.fn(),
  useTrack: () => ({ add: jest.fn(), setStatus: jest.fn() }),
  useRemoveWithUndo: () => jest.fn(),
}));
jest.mock('@tanstack/react-router', () => ({
  Link: ({ children, className }: { children: ReactNode; className?: string }) => (
    <a href="/media" className={className}>
      {children}
    </a>
  ),
}));

const title = (name: string, tmdbId: number): MediaSummary => ({
  tmdbId,
  mediaType: 'tv',
  title: name,
  posterPath: null,
  releaseDate: '2024-03-01',
});
const pending = { isPending: true, isError: false, data: undefined, refetch: jest.fn() };
const failed = { isPending: false, isError: true, data: undefined, refetch: jest.fn() };
const loaded = (data: MediaSummary[]) => ({
  isPending: false,
  isError: false,
  data,
  refetch: jest.fn(),
});

let root: Root;

beforeEach(async () => {
  await i18n.changeLanguage('en');
  jest.mocked(useWatchEntries).mockReturnValue({ data: [] } as never);
  jest.mocked(useMediaSearch).mockReturnValue(pending as never);
  jest.mocked(useTrending).mockReturnValue(pending as never);
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

async function show(query: string) {
  await act(async () =>
    root.render(
      <I18nextProvider i18n={i18n}>
        <SearchResults query={query} />
        <Announcer />
      </I18nextProvider>,
    ),
  );
}

const announced = () => document.querySelector('[role="status"]')?.textContent;
const page = () => document.body.textContent ?? '';

describe('Trending, with nothing typed', () => {
  it('shows a skeleton and announces its own loading', async () => {
    await show('');

    expect(document.querySelectorAll('[data-skeleton]').length).toBeGreaterThan(0);
    expect(announced()).toBe('Loading what’s trending…');
    expect(page()).not.toContain('Searching…');
  });

  it('says Trending failed, with a way to try again, and never blames the search', async () => {
    jest.mocked(useTrending).mockReturnValue(failed as never);
    await show('');

    const alert = document.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('What’s trending couldn’t be loaded.');
    expect(alert?.querySelector('button')?.textContent).toBe('Try again');
    await act(async () => alert?.querySelector('button')?.click());
    expect(failed.refetch).toHaveBeenCalled();
    expect(page()).not.toContain('The search didn’t go through.');
  });

  it('has its own empty text, with no spelling hint for someone who typed nothing', async () => {
    jest.mocked(useTrending).mockReturnValue(loaded([]) as never);
    await show('');

    expect(page()).toContain('Nothing is trending right now');
    expect(page()).not.toContain('check the spelling');
  });

  it('shows each title as a poster with "Add to my lists", and announces how many', async () => {
    jest
      .mocked(useTrending)
      .mockReturnValue(loaded([title('High Tide', 1), title('Low Tide', 2)]) as never);
    await show('');

    const adds = [...document.querySelectorAll('[role="combobox"]')];
    expect(adds.map((add) => add.getAttribute('aria-label'))).toEqual([
      'Add High Tide as…',
      'Add Low Tide as…',
    ]);
    expect(adds.map((add) => add.textContent)).toEqual(['Add to my lists', 'Add to my lists']);
    expect(announced()).toBe('2 titles trending');
  });
});

describe('Media Search results', () => {
  it('announces the search while it runs, then the number of results', async () => {
    await show('high');
    expect(announced()).toBe('Searching…');

    jest.mocked(useMediaSearch).mockReturnValue(loaded([title('High Tide', 1)]) as never);
    await show('high');

    expect(announced()).toBe('1 result');
  });

  it('suggests another spelling when nothing is found', async () => {
    jest.mocked(useMediaSearch).mockReturnValue(loaded([]) as never);
    await show('hihg');

    expect(page()).toContain('No results');
    expect(page()).toContain('check the spelling');
    expect(announced()).toBe('No results');
  });
});
