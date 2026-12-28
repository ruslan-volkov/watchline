import { seriesProgressLine } from '@watchline/domain';

import {
  episodeCode,
  mediaCode,
  storedMediaCode,
  pauseCode,
  progressCode,
  rowCode,
  segmentCode,
  trackCode,
} from './testIds';

describe('mediaCode', () => {
  it('keys a Media by its type and Catalogue id', () => {
    expect(mediaCode({ mediaType: 'tv', tmdbId: 200005 })).toBe('tv-200005');
    expect(mediaCode({ mediaType: 'movie', tmdbId: 100002 })).toBe('movie-100002');
  });
});

describe('storedMediaCode', () => {
  it('keys a stored Media row the same way', () => {
    expect(storedMediaCode({ media_type: 'tv', tmdb_id: 200005 })).toBe('tv-200005');
  });
});

describe('episodeCode', () => {
  it('writes an Episode as its season and number', () => {
    expect(episodeCode({ seasonNumber: 1, episodeNumber: 12 })).toBe('s1e12');
  });
});

describe('rowCode', () => {
  it('adds the Episode a row is about to its Media', () => {
    const episode = { seasonNumber: 1, episodeNumber: 3 };
    expect(rowCode({ mediaType: 'tv', tmdbId: 200005, episode })).toBe('tv-200005-s1e3');
  });

  it('is the Media alone for a row without an Episode', () => {
    expect(rowCode({ mediaType: 'movie', tmdbId: 100002 })).toBe('movie-100002');
  });
});

describe('progressCode', () => {
  it('names the next Episode and the counts', () => {
    const line = seriesProgressLine({
      nextEpisode: { seasonNumber: 1, episodeNumber: 2, title: '', airDate: null },
      watched: 1,
      total: 8,
    });
    expect(progressCode(line)).toBe('next-s1e2-1-8');
  });

  it('says up to date when no Episode is left', () => {
    const line = seriesProgressLine({ nextEpisode: null, watched: 6, total: 6 });
    expect(progressCode(line)).toBe('up-to-date-6-6');
  });
});

describe('trackCode', () => {
  it('is the kebab-case Status of a tracked Media', () => {
    expect(trackCode('tracked', 'plan_to_watch')).toBe('plan-to-watch');
    expect(trackCode('tracked', 'completed')).toBe('completed');
  });

  it('tells a pending Track from an untracked Media', () => {
    expect(trackCode('pending', undefined)).toBe('pending');
    expect(trackCode('untracked', undefined)).toBe('untracked');
    expect(trackCode('tracked', undefined)).toBe('untracked');
  });
});

describe('segmentCode', () => {
  it('shows a pending segment as pending', () => {
    expect(segmentCode({ selected: false, pending: true, disabled: false })).toBe('pending');
  });

  it('keeps the shown Status selected while another one is sent', () => {
    expect(segmentCode({ selected: true, pending: false, disabled: true })).toBe('selected');
  });

  it('tells a disabled segment from an idle one', () => {
    expect(segmentCode({ selected: false, pending: false, disabled: true })).toBe('disabled');
    expect(segmentCode({ selected: false, pending: false, disabled: false })).toBe('idle');
  });
});

describe('pauseCode', () => {
  it('tells a Paused entry from one in the active views', () => {
    expect(pauseCode({ paused: true })).toBe('paused');
    expect(pauseCode({ paused: false })).toBe('active');
  });
});
