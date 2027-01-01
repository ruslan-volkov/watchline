import type { EntryChange } from '@watchline/client';
import type { WatchStatus } from '@watchline/domain';
import { createLastWatched } from './lastWatched';

const change = (
  status: WatchStatus,
  previousStatus: WatchStatus | null,
  marks: EntryChange['marks'] = [],
) => ({ entry: { status }, marks, previousStatus }) as unknown as EntryChange;

const series = { mediaType: 'tv' as const, tmdbId: 42, title: 'High Tide' };

describe('asking for the last Episode watched', () => {
  it('asks when a Series becomes Watching with nothing Marked', () => {
    const asked = createLastWatched();

    asked.ask(change('watching', null), series);

    expect(asked.getState()).toMatchObject({ tmdbId: 42, title: 'High Tide' });
  });

  it('asks when a Tracked Series moves to Watching', () => {
    const asked = createLastWatched();

    asked.ask(change('watching', 'plan_to_watch'), series);

    expect(asked.getState()).toMatchObject({ tmdbId: 42 });
  });

  it.each([
    ['a Movie', change('watching', null), { ...series, mediaType: 'movie' as const }],
    ['another Status', change('plan_to_watch', null), series],
    ['a Series already Watching', change('watching', 'watching'), series],
    [
      'a Series with Marks',
      change('watching', 'plan_to_watch', [
        { season_number: 1, episode_number: 1 },
      ] as unknown as EntryChange['marks']),
      series,
    ],
  ])('doesn’t ask for %s', (_, saved, media) => {
    const asked = createLastWatched();

    asked.ask(saved, media);

    expect(asked.getState()).toBeNull();
  });

  it('forgets the question once closed, and tells whoever listens', () => {
    const asked = createLastWatched();
    const listener = jest.fn();
    asked.subscribe(listener);
    asked.ask(change('watching', null), series);

    asked.close();

    expect(asked.getState()).toBeNull();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('gives each question its own id, so a second one starts afresh', () => {
    const asked = createLastWatched();
    asked.ask(change('watching', null), series);
    const first = asked.getState()?.id;

    asked.ask(change('watching', null), { ...series, tmdbId: 7 });

    expect(asked.getState()?.id).not.toBe(first);
  });
});
