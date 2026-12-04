import {
  aggregateState,
  type DownloadState,
  episodeStateKey,
  stateFromQueueItem,
  stateLabel,
  stateOfEpisodes,
} from '@watchline/domain';

const downloaded: DownloadState = { kind: 'downloaded' };
const none: DownloadState = { kind: 'none' };

describe('stateFromQueueItem', () => {
  it('turns size and sizeleft into a progress', () => {
    expect(stateFromQueueItem({ status: 'downloading', size: 1000, sizeleft: 250 })).toEqual({
      kind: 'downloading',
      progress: 0.75,
    });
  });

  it('calls a waiting download queued', () => {
    expect(stateFromQueueItem({ status: 'queued', size: 1000, sizeleft: 1000 })).toEqual({
      kind: 'queued',
    });
    expect(stateFromQueueItem({ status: 'paused', size: 1000, sizeleft: 1000 })).toEqual({
      kind: 'queued',
    });
  });

  it('does not divide by a missing size', () => {
    expect(stateFromQueueItem({ status: 'downloading' })).toEqual({
      kind: 'downloading',
      progress: 0,
    });
  });
});

describe('aggregateState', () => {
  it('is none for nothing', () => {
    expect(aggregateState([])).toEqual(none);
  });

  it('is downloaded only when every episode is', () => {
    expect(aggregateState([downloaded, downloaded])).toEqual(downloaded);
  });

  it('reports a part on the NAS as partial', () => {
    expect(aggregateState([downloaded, none, none])).toEqual({
      kind: 'partial',
      done: 1,
      total: 3,
    });
  });

  it('averages the progress of what is downloading', () => {
    expect(
      aggregateState([
        { kind: 'downloading', progress: 0.2 },
        { kind: 'downloading', progress: 0.6 },
        downloaded,
      ]),
    ).toEqual({ kind: 'downloading', progress: 0.4 });
  });

  it('prefers movement over a wish', () => {
    expect(aggregateState([{ kind: 'wanted' }, { kind: 'queued' }])).toEqual({ kind: 'queued' });
  });
});

describe('stateLabel', () => {
  it('shows the idle text only when nothing happened', () => {
    expect(stateLabel(none, 'Télécharger')).toBe('Télécharger');
    expect(stateLabel({ kind: 'downloading', progress: 0.424 }, 'x')).toBe('Téléchargement · 42 %');
    expect(stateLabel({ kind: 'partial', done: 3, total: 10 }, 'x')).toBe('3/10 sur le NAS');
  });
});

describe('stateOfEpisodes', () => {
  const states: Record<string, DownloadState> = {
    [episodeStateKey(1, 1)]: downloaded,
    [episodeStateKey(1, 2)]: { kind: 'wanted' },
    [episodeStateKey(2, 1)]: downloaded,
  };

  it('aggregates the listed episodes, by season and episode number', () => {
    expect(
      stateOfEpisodes(states, [
        { seasonNumber: 1, episodeNumber: 1 },
        { seasonNumber: 2, episodeNumber: 1 },
      ]),
    ).toEqual(downloaded);
    expect(
      stateOfEpisodes(states, [
        { seasonNumber: 1, episodeNumber: 1 },
        { seasonNumber: 1, episodeNumber: 2 },
      ]),
    ).toEqual({ kind: 'partial', done: 1, total: 2 });
  });

  it('counts an episode the NAS does not list as none', () => {
    expect(
      stateOfEpisodes(states, [
        { seasonNumber: 1, episodeNumber: 1 },
        { seasonNumber: 3, episodeNumber: 1 },
      ]),
    ).toEqual({ kind: 'partial', done: 1, total: 2 });
  });

  it('is none when the NAS does not know the series', () => {
    expect(stateOfEpisodes(null, [{ seasonNumber: 1, episodeNumber: 1 }])).toEqual(none);
    expect(stateOfEpisodes(undefined, [{ seasonNumber: 1, episodeNumber: 1 }])).toEqual(none);
  });
});
