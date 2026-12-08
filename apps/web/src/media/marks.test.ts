import { episodeCheck, seasonCheck } from './marks';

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
