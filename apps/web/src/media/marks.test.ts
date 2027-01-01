import { episodeCheck, namedByNumber, seasonCheck, seasonRow } from './marks';

describe('episodeCheck: what an Episode’s check box shows and allows', () => {
  it('lets an Aired Episode be Marked', () => {
    expect(episodeCheck({ marked: false, aired: true })).toEqual({
      state: 'unmarked',
      enabled: true,
    });
  });

  it('lets a Marked Episode be Unmarked', () => {
    expect(episodeCheck({ marked: true, aired: true })).toEqual({
      state: 'marked',
      enabled: true,
    });
  });

  it('never lets an Episode that hasn’t Aired be Marked', () => {
    expect(episodeCheck({ marked: false, aired: false })).toEqual({
      state: 'unaired',
      enabled: false,
    });
  });

  it('still lets a Mark on an Episode that hasn’t Aired be taken back', () => {
    expect(episodeCheck({ marked: true, aired: false })).toEqual({
      state: 'marked',
      enabled: true,
    });
  });
});

describe('seasonCheck: a Season’s check, over its Aired Episodes', () => {
  it('Marks the Season when none of its Aired Episodes are Marked', () => {
    expect(seasonCheck({ watched: 0, aired: 4 })).toEqual({ state: 'none', action: 'mark' });
  });

  it('Marks the rest when some are', () => {
    expect(seasonCheck({ watched: 2, aired: 4 })).toEqual({ state: 'some', action: 'mark' });
  });

  it('Unmarks the Season when every Aired Episode is Marked', () => {
    expect(seasonCheck({ watched: 4, aired: 4 })).toEqual({ state: 'all', action: 'unmark' });
  });

  it('offers nothing on a Season with no Aired Episode', () => {
    expect(seasonCheck({ watched: 0, aired: 0 })).toEqual({ state: 'none', action: null });
  });
});

describe('seasonRow: a Season’s count, over all its listed Episodes', () => {
  const episodes = [1, 2, 3, 4, 5, 6].map((episodeNumber) => ({ seasonNumber: 6, episodeNumber }));
  const airedUpTo = (last: number) => (e: { episodeNumber: number }) => e.episodeNumber <= last;
  const markedUpTo = airedUpTo;

  it('counts the Episodes not Aired yet, and ticks the check at 5/6', () => {
    expect(seasonRow(episodes, { isMarked: markedUpTo(5), isAired: airedUpTo(5) })).toEqual({
      watched: 5,
      total: 6,
      check: { state: 'all', action: 'unmark' },
    });
  });

  it('Marks only the Aired rest when some are Marked', () => {
    expect(seasonRow(episodes, { isMarked: markedUpTo(2), isAired: airedUpTo(4) })).toEqual({
      watched: 2,
      total: 6,
      check: { state: 'some', action: 'mark' },
    });
  });

  it('counts a Season with nothing Aired, and offers no check', () => {
    expect(seasonRow(episodes, { isMarked: () => false, isAired: () => false })).toEqual({
      watched: 0,
      total: 6,
      check: { state: 'none', action: null },
    });
  });
});

describe('namedByNumber', () => {
  it('is true for a title that only repeats its number', () => {
    expect(namedByNumber({ title: 'Épisode 3', episodeNumber: 3 })).toBe(true);
    expect(namedByNumber({ title: 'Episode 12', episodeNumber: 12 })).toBe(true);
  });

  it('is false for a real title, or another number', () => {
    expect(namedByNumber({ title: 'Le survivant', episodeNumber: 1 })).toBe(false);
    expect(namedByNumber({ title: 'Episode 12', episodeNumber: 2 })).toBe(false);
  });
});
